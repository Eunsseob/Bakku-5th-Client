import { semantic } from '@/design-tokens';
import { useToastMessage } from '@/features/mypage/hooks/useToastMessage';
import {
  Button,
  Chip,
  Icon,
  TextField,
  Thumbnail,
  Toast,
  TopNavigation,
} from '@/shared/components';
import { useKeyboardGapForLastField } from '@/shared/hooks/useKeyboardGapForLastField';
import { CameraIcon } from 'phosphor-react-native/src/icons/Camera';
import { CaretRightIcon } from 'phosphor-react-native/src/icons/CaretRight';
import { XIcon } from 'phosphor-react-native/src/icons/X';
import { useRef, useState, type ComponentProps, type ComponentRef } from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import PhotoSelection from './PhotoSelection';
import { postCategories, type PostCategoryLabel } from '../api/createPost';

import ExchangeProgress, { type ExchangeProgressValue } from './ExchangeProgress';
import { useValidationScroll } from '../utils/useValidationScroll';

type ExchangeGoodsProps = {
  editing?: boolean;
  headerTitle: string;
  chatEdit?: boolean;
  submitting?: boolean;
  submitToast?: string | null;
  progress: ExchangeProgressValue;
  tags: string[];
  onTagsPress: () => void;
  photos: string[];
  getPhotoSource?: (photo: string) => ComponentProps<typeof Thumbnail>['source'];
  onPhotosChange: (photos: string[]) => void;
  title: string;
  onTitleChange: (title: string) => void;
  category: PostCategoryLabel | '';
  onCategoryChange: (category: PostCategoryLabel) => void;
  condition: string;
  onConditionChange: (condition: string) => void;
  description: string;
  onDescriptionChange: (description: string) => void;
  onBack: () => void;
  onQuit: () => void;
  onNext: () => void;
};

export default function ExchangeGoods(props: ExchangeGoodsProps) {
  const insets = useSafeAreaInsets();
  const [photoPickerOpen, setPhotoPickerOpen] = useState(false);
  const [toast, setToast] = useToastMessage();
  const [submitted, setSubmitted] = useState(false);
  const [titleTouched, setTitleTouched] = useState(false);
  const titleRef = useRef<ComponentRef<typeof TextInput>>(null);
  const { scrollRef, fieldLayout, focusError } = useValidationScroll<
    'photos' | 'title' | 'category' | 'condition'
  >();

  const descriptionKeyboard = useKeyboardGapForLastField(scrollRef);
  const { chatEdit, submitting, submitToast } = props;
  const titleLength = props.title.trim().length;
  const photoError = props.photos.length ? undefined : '제품 사진을 한 장 이상 추가해 주세요.';
  const titleError =
    titleLength === 0
      ? '제품명을 입력해 주세요.'
      : titleLength < 2 || titleLength > 40
        ? '제품명은 2~40자로 입력해 주세요.'
        : undefined;
  const categoryError = props.category ? undefined : '카테고리를 선택해 주세요.';
  const conditionError = props.condition ? undefined : '제품 상태를 선택해 주세요.';
  const next = () => {
    setSubmitted(true);
    if (photoError) focusError('photos', photoError);
    else if (titleError) focusError('title', titleError, titleRef.current);
    else if (!chatEdit && categoryError) focusError('category', categoryError);
    else if (conditionError) focusError('condition', conditionError);
    else props.onNext();
  };

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      className="flex-1 bg-white"
      style={{ paddingLeft: insets.left, paddingRight: insets.right }}
    >
      <TopNavigation
        type="screen"
        title={chatEdit ? '제품 정보 수정' : props.headerTitle}
        onBack={props.onBack}
        trailingLabel="그만두기"
        onTrailingPress={props.onQuit}
      />
      <ScrollView
        ref={scrollRef}
        className="flex-1"
        keyboardShouldPersistTaps="handled"
        contentInsetAdjustmentBehavior="never"
        contentContainerStyle={{
          paddingHorizontal: 16,
          paddingBottom: descriptionKeyboard.paddingBottom,
        }}
        {...descriptionKeyboard.scrollProps}
      >
        {!chatEdit && <ExchangeProgress {...props.progress} />}
        <Text
          style={{ includeFontPadding: false }}
          className={
            chatEdit
              ? 'mt-8 font-sans text-[24px] leading-8 tracking-[-0.48px] text-[#2E303D]'
              : 'mt-[34px] font-sans text-title-3 font-bold text-object-bold'
          }
        >
          {chatEdit ? '교환할 제품을 알려주세요.' : '어떤 제품을 내놓을까요?'}
        </Text>
        <View onLayout={fieldLayout('photos')} className="mt-8 gap-3">
          <Text
            style={{ includeFontPadding: false }}
            className="font-sans text-label-md font-bold text-object-boldest"
          >
            사진
          </Text>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            style={{ height: 74, flexGrow: 0, marginVertical: -5 }}
            contentContainerStyle={{
              gap: 8,
              alignItems: 'center',
              paddingVertical: 5,
              paddingRight: 5,
            }}
          >
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`사진 선택, ${props.photos.length}/5장`}
              onPress={() => {
                if (props.photos.length >= 5) setToast('이미지는 최대 5장까지 첨부할 수 있어요.');
                else setPhotoPickerOpen(true);
              }}
              style={{
                width: 64,
                height: 64,
                flexShrink: 0,
                alignItems: 'center',
                justifyContent: 'center',
                borderWidth: 1,
                borderColor: submitted && photoError ? '#EC0042' : '#00144831',
                borderRadius: 12,
                backgroundColor: '#FFFFFF',
              }}
            >
              <View pointerEvents="none" className="items-center">
                <Icon icon={CameraIcon} size="xl" weight="fill" color={semantic.object.subtle} />
                <Text
                  className="text-center font-sans text-[11px] leading-4 tracking-[-0.11px] text-[#000A3161]"
                  style={{ includeFontPadding: false }}
                >
                  <Text className="text-[#9C43FF]">{props.photos.length}</Text>/5
                </Text>
              </View>
            </Pressable>
            {props.photos.map((uri, index) => (
              <View key={uri} style={{ width: 64, height: 64, flexShrink: 0 }}>
                <Thumbnail
                  source={props.getPhotoSource ? props.getPhotoSource(uri) : uri}
                  size={64}
                  cornerStyle="curved"
                  className="!rounded-xl !border-[#000A4715]"
                  accessibilityLabel={index === 0 ? '대표 사진' : `굿즈 사진 ${index + 1}`}
                />
                {index === 0 && (
                  <View className="absolute inset-x-0 bottom-0 h-4 items-center justify-center rounded-b-xl bg-[#000419AA]">
                    <Text
                      className="text-center font-sans text-[10px] leading-[14px] tracking-[-0.1px] text-[#F2F4F6]"
                      style={{ includeFontPadding: false }}
                    >
                      대표 사진
                    </Text>
                  </View>
                )}
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={`사진 ${index + 1} 삭제`}
                  hitSlop={6}
                  style={{
                    position: 'absolute',
                    right: -5,
                    top: -5,
                    width: 16,
                    height: 16,
                    borderRadius: 8,
                    backgroundColor: '#2E303D',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                  onPress={() =>
                    props.onPhotosChange(props.photos.filter((photo) => photo !== uri))
                  }
                >
                  <Icon icon={XIcon} size="xs" weight="regular" color="#FFFFFF" />
                </Pressable>
              </View>
            ))}
          </ScrollView>
          {submitted && photoError && (
            <Text className="font-sans text-label-md text-theme-red-bold">{photoError}</Text>
          )}
        </View>
        <View onLayout={fieldLayout('title')} className="mt-8">
          <TextField
            inputRef={titleRef}
            label="제품명"
            labelWeight="bold"
            placeholder="제품명을 입력해주세요."
            placeholderTextColor="#99A1AF"
            value={props.title}
            onChangeText={props.onTitleChange}
            onBlur={() => setTitleTouched(true)}
            maxLength={40}
            error={submitted || titleTouched ? titleError : undefined}
          />
        </View>
        {!chatEdit && (
          <View onLayout={fieldLayout('category')} className="mt-8 gap-3">
            <Text className="font-sans text-label-md font-bold text-object-boldest">카테고리</Text>
            <View
              accessibilityRole="radiogroup"
              accessibilityLabel="카테고리"
              className="flex-row flex-wrap gap-2"
            >
              {(Object.keys(postCategories) as PostCategoryLabel[]).map((label) => (
                <Chip
                  key={label}
                  size="sm"
                  accessibilityRole="radio"
                  accessibilityState={{ checked: props.category === label }}
                  hierarchy={props.category === label ? 'primary' : 'secondary'}
                  variant={props.category === label ? 'solid' : 'outlined'}
                  onPress={() => props.onCategoryChange(label)}
                  className="!h-[38px] !px-0"
                  style={{
                    width: label === '기타' ? 53 : 65,
                    backgroundColor: props.category === label ? '#364153' : '#FFFFFF',
                    borderColor: submitted && categoryError ? '#EC0042' : '#D1D5DC',
                  }}
                >
                  {label}
                </Chip>
              ))}
            </View>
            {submitted && categoryError && (
              <Text className="font-sans text-label-md text-theme-red-bold">{categoryError}</Text>
            )}
          </View>
        )}
        <View onLayout={fieldLayout('condition')} className="mt-8 gap-3">
          <Text className="font-sans text-label-md font-bold text-object-boldest">제품 상태</Text>
          <View
            accessibilityRole="radiogroup"
            accessibilityLabel="제품 상태"
            className="flex-row gap-2"
          >
            {['미개봉', '개봉'].map((label) => (
              <Chip
                key={label}
                size="sm"
                accessibilityRole="radio"
                accessibilityState={{ checked: props.condition === label }}
                hierarchy={props.condition === label ? 'primary' : 'secondary'}
                variant={props.condition === label ? 'solid' : 'outlined'}
                onPress={() => props.onConditionChange(label)}
                className="!h-[38px] !px-0"
                style={{
                  width: label === '미개봉' ? 65 : 53,
                  backgroundColor: props.condition === label ? '#364153' : '#FFFFFF',
                  borderColor: submitted && conditionError ? '#EC0042' : '#D1D5DC',
                }}
              >
                {label}
              </Chip>
            ))}
          </View>
          {submitted && conditionError && (
            <Text className="font-sans text-label-md text-theme-red-bold">{conditionError}</Text>
          )}
        </View>
        {!chatEdit && (
          <View className="mt-8 gap-3">
            <Text className="font-sans text-label-md font-bold text-object-boldest">
              태그 <Text className="font-normal text-object-assistive">(선택)</Text>
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`태그 추가, ${props.tags.length}/5개`}
              onPress={props.onTagsPress}
              className="h-[50px] flex-row items-center gap-2 rounded-lg border border-[#D1D5DC] px-3.5"
            >
              <Text
                numberOfLines={1}
                className={`flex-1 font-sans text-[16px] leading-[26px] ${props.tags.length ? 'text-[#030712]' : 'text-[#99A1AF]'}`}
              >
                {props.tags.length
                  ? props.tags.map((tag) => `#${tag}`).join(' ')
                  : '#제품명, #캐릭터명, #작품명'}
              </Text>
              <Icon icon={CaretRightIcon} size="xl" color="#364153" />
            </Pressable>
          </View>
        )}
        <View className="mt-8" onLayout={descriptionKeyboard.onFieldLayout}>
          <TextField
            label="자세한 설명"
            optional
            multiline
            placeholder="제품에 대한 구체적인 사항을 알려주세요."
            placeholderTextColor="#99A1AF"
            value={props.description}
            onChangeText={props.onDescriptionChange}
            {...descriptionKeyboard.focusProps}
            maxLength={1000}
          />
        </View>
      </ScrollView>
      <View
        className="shrink-0 bg-white px-4 pt-3"
        style={{
          paddingBottom: 8 + (chatEdit ? Math.max(34, insets.bottom) : insets.bottom),
          display: descriptionKeyboard.active ? 'none' : 'flex',
        }}
      >
        {(toast || submitToast) && (
          <View
            pointerEvents="none"
            className="-mx-2"
            style={{ marginBottom: Math.max(8, 114 - (8 + insets.bottom + 52 + 12)) }}
          >
            <Toast title={toast || submitToast || ''} className="min-h-11 !bg-[#2E303D]" />
          </View>
        )}
        <Button
          hierarchy="primary"
          size={chatEdit ? 'lg' : undefined}
          onPress={next}
          disabled={submitting}
          className={`!h-[52px] self-stretch !rounded-xl ${chatEdit ? '!bg-[#9C43FF]' : '!bg-[#364153]'}`}
        >
          {chatEdit ? (submitting ? '수정 중…' : '수정하기') : '다음'}
        </Button>
      </View>
      <PhotoSelection
        visible={photoPickerOpen}
        photos={props.photos}
        onClose={() => setPhotoPickerOpen(false)}
        onPhotosChange={props.onPhotosChange}
        onPhotoError={() => setToast('올릴 수 없는 사진이에요')}
      />
    </KeyboardAvoidingView>
  );
}
