import { exchangeKeys, chatKeys } from '@/features/appointment/chat/api/queryKeys';
import { updateNewItem } from '@/features/appointment/chat/api/exchangeApi';
import { uploadPostImages } from '@/features/post-create/api/createPost';
import type { ApiResponse } from '@/shared/api/client';
import { useAuthStore } from '@/shared/api/useAuthStore';
import { useQueryClient } from '@tanstack/react-query';
import { isAxiosError } from 'axios';
import PhotoSelection from '@/features/post-create/components/PhotoSelection';
import {
  Button,
  Chip,
  Icon,
  Modal,
  TextField,
  Thumbnail,
  TopNavigation,
} from '@/shared/components';
import { useKeyboardGapForLastField } from '@/shared/hooks/useKeyboardGapForLastField';
import { CameraIcon } from 'phosphor-react-native/src/icons/Camera';
import { XIcon } from 'phosphor-react-native/src/icons/X';
import { useRef, useState, type ComponentRef } from 'react';
import {
  Alert,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { postImageSource } from '../api/postDetail';
import { useSubmitExchange } from '../hooks/useSubmitExchange';
import { runAsync } from '@/shared/utils/runAsync';

const conditions = ['미개봉', '개봉'] as const;

/** E-3 교환 요청에서 새로 작성한 물건 수정. 없으면 새로 작성(E-1) */
export type NewItemEdit = {
  exchangeId: number;
  /** 지금 올라가 있는 사진 (key · 주소) */
  images: { key: string; url: string }[];
  name: string;
  opened: boolean | null;
  description: string | null;
  /** 저장을 마쳤을 때 */
  onSaved: () => void;
};

function editErrorMessage(error: unknown) {
  if (isAxiosError<ApiResponse<unknown>>(error)) {
    if (error.response?.status === 401) return '로그인이 만료됐어요. 다시 로그인해 주세요.';
    return error.response?.data?.message || '교환 물건을 수정하지 못했어요. 다시 시도해 주세요.';
  }
  return error instanceof Error ? error.message : '교환 물건을 수정하지 못했어요.';
}

export function PostRequestScreen({
  postId,
  onBack,
  onQuit,
  edit,
}: {
  postId: number;
  onBack: () => void;
  onQuit: () => void;
  edit?: NewItemEdit;
}) {
  const insets = useSafeAreaInsets();
  const queryClient = useQueryClient();
  const accessToken = useAuthStore((state) => state.accessToken);
  const [existingImages] = useState(() => new Map(edit?.images.map(({ key, url }) => [key, url])));
  const [photos, setPhotos] = useState<string[]>(() => [...existingImages.keys()]);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [name, setName] = useState(edit?.name ?? '');
  const [condition, setCondition] = useState<(typeof conditions)[number] | undefined>(() =>
    edit && edit.opened !== null ? (edit.opened ? '개봉' : '미개봉') : undefined,
  );
  const [description, setDescription] = useState(edit?.description ?? '');
  const [submitted, setSubmitted] = useState(false);
  const [leaveAction, setLeaveAction] = useState<'back' | 'quit' | null>(null);
  const scrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const descriptionKeyboard = useKeyboardGapForLastField(scrollRef);
  const { busy: requesting, submitExchange } = useSubmitExchange(postId);
  const saving = useRef(false);
  const [isSaving, setIsSaving] = useState(false);
  const busy = edit ? isSaving : requesting;

  const changed =
    !edit ||
    JSON.stringify(photos) !== JSON.stringify(edit.images.map(({ key }) => key)) ||
    name.trim() !== edit.name.trim() ||
    (condition === undefined ? null : condition === '개봉') !== edit.opened ||
    description.trim() !== (edit.description ?? '').trim();

  /** E-3: 새로 고른 사진만 올리고, 원래 사진 key 와 순서대로 섞어 보낸다 */
  const saveEdit = async (current: NewItemEdit, opened: boolean) => {
    if (saving.current) return;
    if (!changed) {
      current.onSaved();
      return;
    }
    saving.current = true;
    setIsSaving(true);
    const { sessionId } = useAuthStore.getState();
    await runAsync(
      async () => {
        const newPhotos = photos.filter((photo) => !existingImages.has(photo));
        const uploaded = newPhotos.length ? await uploadPostImages(newPhotos, 'EXCHANGE') : [];
        if (useAuthStore.getState().sessionId !== sessionId) return;
        // 새 사진은 올린 순서(newPhotos)대로 키를 받는다
        const uploadedIndex = new Map(newPhotos.map((photo, index) => [photo, index]));
        await updateNewItem(current.exchangeId, {
          imageKeys: photos.map((photo) =>
            existingImages.has(photo) ? photo : uploaded[uploadedIndex.get(photo) ?? -1],
          ),
          name: name.trim(),
          opened,
          description: description.trim() || null,
        });
        if (useAuthStore.getState().sessionId !== sessionId) return;
        void queryClient.invalidateQueries({ queryKey: exchangeKeys.all });
        void queryClient.invalidateQueries({ queryKey: chatKeys.all });
        current.onSaved();
      },
      {
        onError: (error: unknown) => {
          if (useAuthStore.getState().sessionId !== sessionId) return;
          Alert.alert('수정 실패', editErrorMessage(error));
        },
        onFinally: () => {
          saving.current = false;
          setIsSaving(false);
        },
      },
    );
  };

  const submit = () => {
    setSubmitted(true);
    if (!photos.length || name.trim().length < 2 || !condition) return;
    Keyboard.dismiss();
    if (edit) {
      void saveEdit(edit, condition === '개봉');
      return;
    }
    void submitExchange(async () => ({
      offerType: 'NEW',
      newItem: {
        imageKeys: await uploadPostImages(photos, 'EXCHANGE'),
        name: name.trim(),
        opened: condition === '개봉',
        description: description.trim() || null,
      },
    }));
  };

  const confirmLeaving = (action: 'back' | 'quit') => {
    if (busy) return;
    const empty = !photos.length && !name && !condition && !description;
    if ((edit && !changed) || (action === 'back' && !edit && empty)) {
      onBack();
      return;
    }
    Keyboard.dismiss();
    setLeaveAction(action);
  };
  const closeDiscardConfirm = () => setLeaveAction(null);
  /** 원래 사진(서버)은 토큰을 붙여 보여주고, 새로 고른 사진은 기기 주소 그대로 */
  const photoSource = (photo: string) => {
    const url = existingImages.get(photo);
    return url && accessToken ? postImageSource(url, accessToken) : photo;
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      className="flex-1 bg-surface-standard"
      style={{ paddingLeft: insets.left, paddingRight: insets.right }}
    >
      <TopNavigation
        type="screen"
        title={edit ? '제품 정보 수정' : '제품 정보 입력'}
        onBack={() => confirmLeaving('back')}
        trailingLabel="그만두기"
        onTrailingPress={() => confirmLeaving('quit')}
      />
      <ScrollView
        ref={scrollRef}
        className="flex-1"
        keyboardShouldPersistTaps="handled"
        contentInsetAdjustmentBehavior="never"
        contentContainerStyle={{
          paddingHorizontal: 16,
          paddingTop: 32,
          paddingBottom: descriptionKeyboard.paddingBottom,
          gap: 32,
        }}
        {...descriptionKeyboard.scrollProps}
      >
        <Text
          accessibilityRole="header"
          className="font-sans text-[24px] leading-8 tracking-[-0.48px] text-object-bold"
        >
          교환할 제품을 알려주세요.
        </Text>
        <View className="gap-3">
          <Text className="font-sans text-label-md font-semibold text-object-boldest">사진</Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: 8 }}
          >
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`사진 추가, ${photos.length}/5장`}
              onPress={() => setPickerOpen(true)}
              disabled={busy}
              className="h-16 w-16 items-center justify-center rounded-xl border border-stroke-alpha-subtle"
            >
              <Icon icon={CameraIcon} size="xl" color="#000B3A52" />
              <Text className="font-sans text-label-sm text-object-subtle">{photos.length}/5</Text>
            </Pressable>
            {photos.map((photo, index) => (
              <View key={photo}>
                <Thumbnail
                  source={photoSource(photo)}
                  size={64}
                  cornerStyle="curved"
                  accessibilityLabel={`제품 사진 ${index + 1}`}
                />
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`사진 ${index + 1} 삭제`}
                  hitSlop={6}
                  disabled={busy}
                  onPress={() => setPhotos((current) => current.filter((uri) => uri !== photo))}
                  className="absolute right-0 top-0 h-5 w-5 items-center justify-center rounded-full bg-fill-boldest"
                >
                  <Icon icon={XIcon} size="xs" color="#FFFFFF" />
                </Pressable>
              </View>
            ))}
          </ScrollView>
          {submitted && !photos.length && (
            <Text className="font-sans text-label-md text-theme-red-bold">
              사진을 한 장 이상 추가해 주세요.
            </Text>
          )}
        </View>
        <TextField
          label="제품명"
          accessibilityLabel="제품명"
          placeholder="제품명을 입력해주세요."
          value={name}
          onChangeText={setName}
          disabled={busy}
          maxLength={40}
          error={
            submitted && name.trim().length < 2 ? '제품명을 2자 이상 입력해 주세요.' : undefined
          }
        />
        <View className="gap-3">
          <Text className="font-sans text-label-md font-semibold text-object-boldest">
            상품 상태
          </Text>
          <View
            accessibilityRole="radiogroup"
            accessibilityLabel="상품 상태"
            className="flex-row gap-2"
          >
            {conditions.map((label) => (
              <Chip
                key={label}
                size="md"
                hierarchy={condition === label ? 'primary' : 'secondary'}
                variant={condition === label ? 'solid' : 'outlined'}
                accessibilityRole="radio"
                accessibilityState={{ checked: condition === label }}
                onPress={() => setCondition(label)}
                disabled={busy}
              >
                {label}
              </Chip>
            ))}
          </View>
          {submitted && !condition && (
            <Text className="font-sans text-label-md text-theme-red-bold">
              상품 상태를 선택해 주세요.
            </Text>
          )}
        </View>
        <View onLayout={descriptionKeyboard.onFieldLayout}>
          <TextField
            label="자세한 설명"
            accessibilityLabel="자세한 설명"
            optional
            multiline
            placeholder="제품에 대한 구체적인 사항을 알려주세요."
            value={description}
            onChangeText={setDescription}
            disabled={busy}
            maxLength={1000}
            {...descriptionKeyboard.focusProps}
          />
        </View>
      </ScrollView>
      <View
        className="px-4 pt-2.5"
        style={{
          paddingBottom: 10 + insets.bottom,
          display: descriptionKeyboard.active ? 'none' : 'flex',
        }}
      >
        <Button className="self-stretch" disabled={busy} onPress={submit}>
          {edit
            ? busy
              ? '수정 중…'
              : '수정하기'
            : busy
              ? '교환 요청 보내는 중…'
              : '교환 요청하기'}
        </Button>
      </View>
      <PhotoSelection
        visible={pickerOpen}
        photos={photos}
        onClose={() => setPickerOpen(false)}
        onPhotosChange={setPhotos}
      />
      <Modal
        visible={leaveAction !== null}
        title={edit ? '수정을 중단할까요?' : '작성을 중단할까요?'}
        description={edit ? '수정한 내용은 저장되지 않아요.' : '작성된 내용은 저장되지 않아요.'}
        primary={{
          label: edit ? '수정 중단' : '작성 중단',
          feedback: 'destructive',
          onPress: () => {
            closeDiscardConfirm();
            if (leaveAction === 'quit') onQuit();
            else if (leaveAction === 'back') onBack();
          },
        }}
        secondary={{ label: '취소', onPress: closeDiscardConfirm }}
        maxWidth={311}
        onRequestClose={closeDiscardConfirm}
      />
    </KeyboardAvoidingView>
  );
}
