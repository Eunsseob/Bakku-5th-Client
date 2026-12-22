import { isAxiosError } from 'axios';
import { uuid } from 'expo';
import { router, Stack } from 'expo-router';
import { useEffect, useRef, useState } from 'react';
import { Alert } from 'react-native';

import { useExchangeStore } from '@/features/home/store/useExchangeStore';
import { homePostsKey } from '@/features/home/api/homePosts';
import {
  getPostDetail,
  postDetailKey,
  postEditLockedMessage,
  postImageSource,
  type PostDetailResponse,
} from '@/features/home/api/postDetail';
import { queryClient } from '@/shared/api/queryClient';
import { useAuthStore } from '@/shared/api/useAuthStore';
import { runAsync } from '@/shared/utils/runAsync';
import { useToastMessage } from '@/features/mypage/hooks/useToastMessage';
import { Modal } from '@/shared/components/display/Modal';
import { Loading } from '@/shared/components/indicator/Loading';
import {
  createPost,
  PostImageValidationError,
  postCategories,
  postSubmitError,
  updatePost,
  uploadPostImages,
  type CreatePostBody,
  type PostCategoryLabel,
  type UpdatePostBody,
} from '../api/createPost';
import { useWriteTagsStore } from '../store/useWriteTagsStore';
import ExchangeGoods from './ExchangeGoods';
import ExchangePlace from './ExchangePlace';
import ExchangeTiming from './ExchangeTiming';
import ExchangeWanted from './ExchangeWanted';
import type { MapPoint } from '@/features/home/components/MapCanvas';

export default function WritePost({
  originalPost: initialPost,
  chatEdit = false,
  onDiscardDraft,
}: {
  originalPost?: PostDetailResponse;
  chatEdit?: boolean;
  onDiscardDraft?: () => void;
}) {
  const [originalPost] = useState(initialPost);
  const editing = !!originalPost;
  const [step, setStep] = useState<1 | 2 | 3 | 4 | 5>(editing ? 3 : 1);
  const addPost = useExchangeStore((state) => state.addPost);
  const accessToken = useAuthStore((state) => state.accessToken);
  const tags = useWriteTagsStore((state) => (editing ? state.editTags : state.tags));
  useEffect(() => {
    const draft = useWriteTagsStore.getState();
    if (originalPost) {
      draft.setEditTags(originalPost.tags ?? []);
      return () => draft.setEditTags([]);
    }
    return () => draft.setTags([]);
  }, [originalPost]);
  const [existingImages] = useState(
    () => new Map(originalPost?.images.map(({ key, url }) => [key, url])),
  );
  const [photos, setPhotos] = useState(() => [...existingImages.keys()]);
  const [title, setTitle] = useState(originalPost?.title ?? '');
  const [category, setCategory] = useState<PostCategoryLabel | ''>(
    () =>
      (Object.keys(postCategories) as PostCategoryLabel[]).find(
        (label) => postCategories[label] === originalPost?.category,
      ) ?? '',
  );
  const [conditions, setConditions] = useState([originalPost?.opened ? '개봉' : '미개봉']);
  const [wanted, setWanted] = useState(originalPost?.wantedItem ?? '');
  const [anyItem, setAnyItem] = useState(editing && originalPost.wantedItem === null);
  const [location, setLocation] = useState(originalPost?.place.name ?? '');
  const [locationDetail, setLocationDetail] = useState(originalPost?.place.memo ?? '');
  const [regionName, setRegionName] = useState(originalPost?.place.regionName ?? '');
  const [locationPoint, setLocationPoint] = useState<MapPoint | undefined>(
    originalPost
      ? { latitude: originalPost.place.lat, longitude: originalPost.place.lng }
      : undefined,
  );
  const [onsite, setOnsite] = useState(true);
  const totalSteps = !editing && onsite ? 4 : 3;
  const headerTitle = editing ? '교환글 수정' : onsite ? '지금 교환' : '일반 교환';
  const [minutes, setMinutes] = useState(0);
  const [description, setDescription] = useState(originalPost?.description ?? '');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isUploadingPhotos, setIsUploadingPhotos] = useState(false);
  const [showDiscardConfirm, setShowDiscardConfirm] = useState(false);
  const [toast, setToast] = useToastMessage();
  const submitting = useRef(false);
  const uploadedImages = useRef<{ sessionId: number; photos: string; keys: string[] } | null>(null);
  const publishAttempt = useRef<{ body: string; key: string } | null>(null);
  const postTitle = title.trim();
  const memo = locationDetail.trim();
  const valid =
    photos.length > 0 &&
    postTitle.length >= 2 &&
    postTitle.length <= 40 &&
    conditions.length > 0 &&
    ((chatEdit && editing) ||
      (!!category &&
        (anyItem || !!wanted.trim()) &&
        !!location.trim() &&
        !!regionName &&
        !!locationPoint &&
        (memo.length === 0 || memo.length >= 2))) &&
    (editing || !onsite || (Number.isInteger(minutes) && minutes > 0 && minutes <= 1440));
  const returnToDetail = (id: number) => {
    if (router.canGoBack()) router.back();
    else router.replace({ pathname: '/post/[id]', params: { id: String(id) } });
  };
  const requestQuit = () => {
    if (!submitting.current) setShowDiscardConfirm(true);
  };
  const closeDiscardConfirm = () => setShowDiscardConfirm(false);
  const discard = () => {
    if (submitting.current) return;
    closeDiscardConfirm();
    if (originalPost) {
      returnToDetail(originalPost.id);
      return;
    }
    onDiscardDraft?.();
    if (router.canGoBack()) {
      router.back();
    } else {
      router.replace('/(main)/home');
    }
  };
  const submit = async () => {
    if (submitting.current || !valid || !locationPoint || !category) return;
    const { accessToken, sessionId } = useAuthStore.getState();
    if (!accessToken) {
      Alert.alert('로그인이 필요해요', '교환글을 저장하려면 로그인해 주세요.');
      return;
    }

    submitting.current = true;
    setIsSubmitting(true);
    // try 는 runAsync 안에 둔다 (React Compiler 가 이 화면을 최적화하도록). 동작은 같다
    await runAsync(
      async () => {
        const newPhotos = photos.filter((photo) => !existingImages.has(photo));
        const photoFingerprint = JSON.stringify(newPhotos);
        if (
          uploadedImages.current?.photos !== photoFingerprint ||
          uploadedImages.current.sessionId !== sessionId
        ) {
          let keys: string[] | null = [];
          if (newPhotos.length) {
            setIsUploadingPhotos(true);
            keys = await uploadPostImages(newPhotos)
              .catch((error: unknown) => {
                const status = isAxiosError(error) ? error.response?.status : undefined;
                if (error instanceof PostImageValidationError || status === 413 || status === 415) {
                  setToast('올릴 수 없는 사진이에요');
                  return null;
                }
                throw error;
              })
              .finally(() => setIsUploadingPhotos(false));
          }
          if (!keys) return;
          uploadedImages.current = { sessionId, photos: photoFingerprint, keys };
        }
        if (useAuthStore.getState().sessionId !== sessionId)
          throw new Error('로그인을 다시 확인해 주세요.');
        const uploadedKeys = uploadedImages.current.keys;
        // 새 사진은 올린 순서(newPhotos)대로 키를 받는다
        const uploadedIndex = new Map(newPhotos.map((photo, index) => [photo, index]));
        const fields: UpdatePostBody = {
          imageKeys: photos.map((photo) =>
            existingImages.has(photo) ? photo : uploadedKeys[uploadedIndex.get(photo) ?? -1],
          ),
          title: postTitle,
          category: postCategories[category],
          opened: conditions.includes('개봉'),
          tags,
          description: description.trim() || null,
          wantedItem: anyItem ? null : wanted.trim(),
          place: {
            lat: locationPoint.latitude,
            lng: locationPoint.longitude,
            name: location.trim(),
            regionName,
            memo: memo || null,
          },
        };
        if (originalPost) {
          const originalFields = {
            imageKeys: originalPost.images.map(({ key }) => key),
            title: originalPost.title.trim(),
            category: originalPost.category,
            opened: originalPost.opened,
            tags: originalPost.tags ?? [],
            description: originalPost.description?.trim() || null,
            wantedItem: originalPost.wantedItem?.trim() || null,
            place: {
              lat: originalPost.place.lat,
              lng: originalPost.place.lng,
              name: originalPost.place.name.trim(),
              regionName: originalPost.place.regionName,
              memo: originalPost.place.memo?.trim() || null,
            },
          };
          const postId = String(originalPost.id);
          const detailKey = postDetailKey(postId, sessionId);
          const latest = await getPostDetail(postId);
          if (useAuthStore.getState().sessionId !== sessionId)
            throw new Error('로그인을 다시 확인해 주세요.');
          const showLocked = (current: PostDetailResponse) => {
            queryClient.setQueryData(detailKey, current);
            Alert.alert('교환글 수정', postEditLockedMessage, [
              { text: '확인', onPress: () => returnToDetail(originalPost.id) },
            ]);
          };
          if (!latest.isMine) throw new Error('작성자만 게시글을 수정할 수 있어요.');
          if (latest.status !== 'AVAILABLE') {
            showLocked(latest);
            return;
          }
          if (JSON.stringify(fields) === JSON.stringify(originalFields)) {
            returnToDetail(originalPost.id);
            return;
          }
          const updated = await updatePost(
            originalPost.id,
            chatEdit
              ? {
                  ...fields,
                  category:
                    Object.values(postCategories).find((value) => value === latest.category) ??
                    fields.category,
                  tags: latest.tags ?? [],
                  wantedItem: latest.wantedItem,
                  place: latest.place,
                }
              : fields,
          ).then(
            () => true,
            async (error: unknown) => {
              const current = await getPostDetail(postId).catch(() => null);
              if (
                current &&
                current.status !== 'AVAILABLE' &&
                useAuthStore.getState().sessionId === sessionId
              ) {
                showLocked(current);
                return false;
              }
              throw error;
            },
          );
          if (!updated) return;
          if (useAuthStore.getState().sessionId !== sessionId) return;
          await queryClient.invalidateQueries({ queryKey: detailKey });
          void queryClient.invalidateQueries({ queryKey: homePostsKey });
          returnToDetail(originalPost.id);
          return;
        }
        const body: CreatePostBody = { ...fields, nowExchangeMinutes: onsite ? minutes : null };
        const fingerprint = JSON.stringify(body);
        if (publishAttempt.current?.body !== fingerprint) {
          publishAttempt.current = { body: fingerprint, key: uuid.v4() };
        }
        const id = await createPost(body, publishAttempt.current.key);
        void queryClient.invalidateQueries({ queryKey: homePostsKey });
        addPost({
          id,
          isMine: true,
          title: body.title,
          category,
          wanted: anyItem ? '상관없음' : wanted.trim(),
          photos,
          tags,
          condition: conditions,
          location,
          locationDetail,
          locationPoint,
          onsite,
          remaining: onsite ? minutes : 0,
          minutes: 0,
          distance: 0,
          description: description.trim(),
        });
        router.replace({ pathname: '/post/[id]', params: { id: String(id) } });
      },
      {
        onError: (error) =>
          Alert.alert(
            editing ? '교환글 수정 실패' : '교환글 작성 실패',
            postSubmitError(error, editing),
          ),
        onFinally: () => {
          submitting.current = false;
          setIsSubmitting(false);
        },
      },
    );
  };
  const renderStep = () => {
    if (step === 1 || step === 2) {
      return (
        <ExchangeTiming
          step={step}
          minutes={minutes}
          onDurationSelect={setMinutes}
          onsite={onsite}
          onSelect={setOnsite}
          onQuit={requestQuit}
          onBack={step === 2 ? () => setStep(1) : discard}
          onNext={() => setStep(step === 1 && onsite ? 2 : 3)}
        />
      );
    }
    if (step === 3) {
      return (
        <ExchangeGoods
          editing={editing}
          headerTitle={headerTitle}
          chatEdit={chatEdit}
          submitting={isSubmitting}
          submitToast={chatEdit ? toast : undefined}
          progress={{ current: totalSteps - 2, total: totalSteps }}
          tags={tags}
          onTagsPress={() =>
            router.push(editing ? '/post/edit-tags' : '/(main)/(post-create)/write-tags')
          }
          photos={photos}
          getPhotoSource={(photo) => {
            const url = existingImages.get(photo);
            return url && accessToken ? postImageSource(url, accessToken) : photo;
          }}
          onPhotosChange={setPhotos}
          title={title}
          onTitleChange={setTitle}
          category={category}
          onCategoryChange={setCategory}
          condition={conditions.find((value) => value === '미개봉' || value === '개봉') ?? ''}
          onConditionChange={(value) => setConditions([value])}
          description={description}
          onDescriptionChange={setDescription}
          onQuit={requestQuit}
          onBack={() => (editing ? requestQuit() : setStep(onsite ? 2 : 1))}
          onNext={chatEdit ? submit : () => setStep(4)}
        />
      );
    }
    if (step === 4) {
      return (
        <ExchangeWanted
          headerTitle={headerTitle}
          progress={{ current: totalSteps - 1, total: totalSteps }}
          wanted={wanted}
          onWantedChange={setWanted}
          anyItem={anyItem}
          onAnyItemChange={setAnyItem}
          onQuit={requestQuit}
          onBack={() => setStep(3)}
          onNext={() => setStep(5)}
        />
      );
    }
    return (
      <ExchangePlace
        editing={editing}
        headerTitle={headerTitle}
        progress={{ current: totalSteps, total: totalSteps }}
        location={location}
        detail={locationDetail}
        point={locationPoint}
        regionName={regionName}
        onLocationChange={(place, region, point) => {
          setLocation(place);
          setRegionName(region);
          setLocationPoint(point);
        }}
        onDetailChange={setLocationDetail}
        submitting={isSubmitting}
        uploadingPhotos={isUploadingPhotos}
        toast={toast}
        onQuit={requestQuit}
        onBack={() => {
          if (!submitting.current) setStep(4);
        }}
        onSubmit={submit}
      />
    );
  };

  return (
    <>
      <Stack.Screen options={{ headerShown: false }} />
      {renderStep()}
      {/* 사진 올리는 동안 화면을 덮는다 (Figma 내 굿즈 정보-사진 업로드-업로드 중) */}
      {isUploadingPhotos && <Loading overlay accessibilityLabel="사진 올리는 중" />}
      <Modal
        visible={showDiscardConfirm}
        title="작성을 중단할까요?"
        description="작성된 내용은 저장되지 않아요."
        primary={{ label: '작성 중단', feedback: 'destructive', onPress: discard }}
        secondary={{ label: '취소', onPress: closeDiscardConfirm }}
        maxWidth={311}
        onRequestClose={closeDiscardConfirm}
      />
    </>
  );
}
