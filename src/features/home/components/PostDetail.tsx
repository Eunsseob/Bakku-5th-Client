import { semantic } from '@/design-tokens';
import { postCategories } from '@/features/post-create/api/createPost';
import { useAuthStore } from '@/shared/api/useAuthStore';
import {
  BottomSheet,
  Button,
  ListItem,
  PlaceSummary,
  Toast,
  TopNavigation,
} from '@/shared/components';
import { InteractionLayer } from '@/shared/components/decoration/InteractionLayer';
import { useNow } from '@/shared/hooks/useNow';
import { runAsync } from '@/shared/utils/runAsync';
import { isAxiosError } from 'axios';
import { type InfiniteData, useQuery, useQueryClient } from '@tanstack/react-query';
import { router, Stack, useLocalSearchParams } from 'expo-router';
import { CaretRightIcon } from 'phosphor-react-native/src/icons/CaretRight';
import { ArrowsClockwiseIcon } from 'phosphor-react-native/src/icons/ArrowsClockwise';
import { DotsThreeVerticalIcon } from 'phosphor-react-native/src/icons/DotsThreeVertical';
import { ListBulletsIcon } from 'phosphor-react-native/src/icons/ListBullets';
import { PencilSimpleIcon } from 'phosphor-react-native/src/icons/PencilSimple';
import { SirenIcon } from 'phosphor-react-native/src/icons/Siren';
import { TrashIcon } from 'phosphor-react-native/src/icons/Trash';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  deletePost,
  getPostDetail,
  postDeleteError,
  postDeleteLockedMessage,
  postDetailError,
  postEditLockedMessage,
  postDetailKey,
  postImageSource,
} from '../api/postDetail';
import { homePostsKey, type HomePostsPage } from '../api/homePosts';
import { useExchangeStore } from '../store/useExchangeStore';
import { exchangeExpiryWarningMs } from '../utils/exchangeExpiry';
import { timeAgo } from '../utils/timeAgo';
import OtherPostDetails, { DetailField, PostAuthorRow, PostDetailCounts } from './OtherPostDetails';
import MapCanvas from './MapCanvas';
import MapPreviewButton from './MapPreviewButton';
import PostGallery from './PostGallery';
import PostPreviewText from './PostPreviewText';
import ChatPostEditSheet from './ChatPostEditSheet';
import PostDeleteConfirmModal from './PostDeleteConfirmModal';

function DetailDivider() {
  return (
    <View style={{ height: 0 }}>
      <View
        style={{
          position: 'absolute',
          left: 0,
          right: 0,
          top: 0,
          height: 1,
          backgroundColor: '#E5E7EB',
        }}
      />
    </View>
  );
}

function DetailBadge({ children }: { children: string }) {
  return (
    <View
      style={{
        height: 20,
        paddingHorizontal: 6,
        borderRadius: 4,
        backgroundColor: '#F3F4F6',
        justifyContent: 'center',
      }}
    >
      <Text
        className="font-sans"
        style={{
          fontSize: 11,
          lineHeight: 16,
          color: '#4A5565',
          includeFontPadding: false,
        }}
      >
        {children}
      </Text>
    </View>
  );
}

export default function PostDetail() {
  const { id, fromChat, reportCompleted } = useLocalSearchParams<{
    id: string;
    fromChat?: string;
    reportCompleted?: string;
  }>();
  const isChatPreview = fromChat === '1';
  const accessToken = useAuthStore((state) => state.accessToken);
  const sessionId = useAuthStore((state) => state.sessionId);
  const queryClient = useQueryClient();
  const detailKey = postDetailKey(id, sessionId);
  const validId = typeof id === 'string' && /^[1-9]\d*$/.test(id);
  // 같은 글은 캐시를 같이 쓴다. 다시 들어오면 받아 둔 내용을 바로 보여주고, 뒤에서 최신으로 다시 읽는다
  const detail = useQuery({
    queryKey: detailKey,
    queryFn: ({ signal }) => getPostDetail(id, signal),
    enabled: validId && !!accessToken,
    staleTime: 0,
    retry: false,
  });
  const insets = useSafeAreaInsets();
  const [mapOpen, setMapOpen] = useState(false);
  const [postMenuOpen, setPostMenuOpen] = useState(false);
  const pendingOtherPostAction = useRef<(() => void) | null>(null);
  const pendingChatPostEdit = useRef(false);
  const pendingCompleteTitle = useRef<string | null>(null);
  const [exchangeSheetOpen, setExchangeSheetOpen] = useState(false);
  const pendingExchangeRoute = useRef<'/post/request' | '/post/select-offer' | null>(null);
  const [dismissedReport, setDismissedReport] = useState<string>();
  const [deletePhase, setDeletePhase] = useState<'closing' | 'confirming' | null>(null);
  const deleteInProgress = useRef<'closing' | 'confirming' | 'deleting' | null>(null);
  const deleteBusy = deletePhase !== null;
  const showReportToast = !!detail.data && !!reportCompleted && reportCompleted !== dismissedReport;
  useEffect(() => {
    if (!showReportToast) return;
    const timeout = setTimeout(() => setDismissedReport(reportCompleted), 3000);
    return () => clearTimeout(timeout);
  }, [reportCompleted, showReportToast]);
  const images = detail.data?.images;
  const photos = useMemo(() => {
    if (!images || !accessToken) return [];

    // cacheKey 는 사진 주소 (postImageSource). 다시 들어와도 받은 사진은 캐시에서 바로 보여준다
    return images
      .map(({ url }) => postImageSource(url, accessToken))
      .filter((source) => source !== null);
  }, [images, accessToken]);
  // 'n분 전' · 지금교환 남은 시간(분 단위). 30초마다 맞춘다
  const endsAt = Date.parse(detail.data?.nowExchangeEndsAt ?? '');
  const now = useNow();
  const remainingMs = endsAt - now;
  const goBack = () => {
    if (router.canGoBack()) router.back();
    else router.replace('/(main)/home');
  };

  const isLoadingDetail = Boolean(accessToken) && validId && detail.isPending;
  // 캐시로 먼저 보여준 글이 다시 읽어 보니 지워졌거나(404) 볼 수 없으면 캐시 대신 안내를 띄운다.
  // 그 밖의 실패(네트워크 등)는 받아 둔 내용을 그대로 둔다
  const errorStatus = isAxiosError(detail.error) ? detail.error.response?.status : undefined;
  const detailGone = errorStatus === 401 || errorStatus === 403 || errorStatus === 404;

  if (!accessToken || !validId || !detail.data || detailGone)
    return (
      <View
        className="flex-1 items-center justify-center gap-6 bg-white px-4"
        style={{ paddingTop: insets.top, paddingBottom: insets.bottom }}
      >
        <Stack.Screen options={{ headerShown: false }} />
        {isLoadingDetail ? (
          <ActivityIndicator accessibilityLabel="게시글 불러오는 중" />
        ) : (
          <Text className="font-sans text-[16px] text-[#364153]">
            {!validId
              ? '게시글을 찾을 수 없어요.'
              : !accessToken
                ? '게시글을 보려면 로그인해 주세요.'
                : postDetailError(detail.error)}
          </Text>
        )}
        {accessToken && validId && detail.isError && (
          <Button hierarchy="primary" onPress={() => void detail.refetch()}>
            다시 시도
          </Button>
        )}
        {!isLoadingDetail && (
          <Button hierarchy="primary" onPress={goBack}>
            돌아가기
          </Button>
        )}
      </View>
    );

  const response = detail.data;
  const closePostMenu = () => {
    if (!deleteInProgress.current) setPostMenuOpen(false);
  };
  const closeOtherPostMenuAndRun = (action: () => void) => {
    if (Platform.OS === 'ios') pendingOtherPostAction.current = action;
    closePostMenu();
    if (Platform.OS !== 'ios') action();
  };
  const resetDelete = () => {
    deleteInProgress.current = null;
    setDeletePhase(null);
  };
  const requestDelete = () => {
    if (deleteInProgress.current || !response.isMine || response.status !== 'AVAILABLE') return;
    const phase = Platform.OS === 'ios' ? 'closing' : 'confirming';
    deleteInProgress.current = phase;
    setDeletePhase(phase);
    setPostMenuOpen(false);
  };
  const cancelDelete = () => {
    if (deleteInProgress.current === 'confirming') resetDelete();
  };
  const confirmDelete = async () => {
    if (deleteInProgress.current !== 'confirming') return;
    deleteInProgress.current = 'deleting';
    const sameSession = () => useAuthStore.getState().sessionId === sessionId;
    await runAsync(
      async () => {
        if (!sameSession()) return;
        const latest = await getPostDetail(id);
        if (!sameSession()) return;
        queryClient.setQueryData(detailKey, latest);
        if (!latest.isMine || latest.status !== 'AVAILABLE') {
          Alert.alert('교환글 삭제', postDeleteLockedMessage);
          return;
        }
        await deletePost(id);
        if (!sameSession()) return;
        const listKey = [...homePostsKey, sessionId];
        await queryClient.cancelQueries({ queryKey: listKey });
        if (!sameSession()) return;
        queryClient.setQueriesData<InfiniteData<HomePostsPage>>(
          { queryKey: listKey },
          (cached) =>
            cached && {
              ...cached,
              pages: cached.pages.map((page) => ({
                ...page,
                content: page.content.filter((post) => post.id !== response.id),
              })),
            },
        );
        useExchangeStore.getState().removeOwnPost(response.id);
        void queryClient.invalidateQueries({ queryKey: listKey });
        goBack();
      },
      {
        onError: (error) => {
          if (!sameSession()) return;
          Alert.alert('교환글 삭제 실패', postDeleteError(error));
          void detail.refetch();
        },
        onFinally: resetDelete,
      },
    );
  };
  const age = timeAgo(response.createdAt, now);
  const post = {
    ...response,
    photos,
    category:
      Object.entries(postCategories).find(([, value]) => value === response.category)?.[0] ??
      response.category,
    wanted: response.wantedItem ?? '상관없음',
    condition: response.opened ? '개봉' : '미개봉',
    location: response.place.name,
    locationDetail: response.place.memo,
    locationPoint: { latitude: response.place.lat, longitude: response.place.lng },
  };
  const requestCount = post.requestCount;
  const isNow = post.nowExchange || !!post.nowExchangeEndsAt;
  const isOtherPost = !post.isMine;
  const activeNowExchange = isNow && remainingMs > 0;
  const useSharedDetails = isOtherPost || isNow;
  const authorName = post.author.nickname;
  const openAuthorProfile = () => {
    router.push({
      pathname: '/post/author',
      params: { userId: String(post.author.userId), postId: String(post.id) },
    });
  };
  const actionDisabled = !post.isMine && !post.chatRoomId && !post.canRequest;
  const canOpenExchangeSheet = !post.isMine && !post.chatRoomId && post.canRequest;
  const closeExchangeSheet = () => setExchangeSheetOpen(false);
  const openExchangeRoute = (pathname: '/post/request' | '/post/select-offer') => {
    if (pendingExchangeRoute.current) return;
    if (Platform.OS === 'ios') pendingExchangeRoute.current = pathname;
    closeExchangeSheet();
    if (Platform.OS !== 'ios') router.push({ pathname, params: { id } });
  };
  const actionLabel = post.isMine
    ? requestCount > 0
      ? `받은 교환 요청 ${requestCount}개 보기`
      : '받은 교환 요청 보기'
    : post.chatRoomId
      ? '채팅으로 이동'
      : post.canRequest
        ? '교환 요청하기'
        : '교환을 요청할 수 없어요';
  const statusLabel =
    post.status === 'COMPLETED'
      ? '교환 완료'
      : post.status === 'RESERVED'
        ? '예약 중'
        : '교환 가능';

  return (
    <View
      className="flex-1 bg-white"
      style={{ paddingLeft: insets.left, paddingRight: insets.right }}
    >
      <Stack.Screen options={{ headerShown: false }} />
      <TopNavigation
        type="screen"
        onBack={goBack}
        actions={[
          {
            icon: DotsThreeVerticalIcon,
            accessibilityLabel: '게시글 더보기',
            onPress: () => {
              if (__DEV__ && post.isMine)
                console.info('[post-delete] menu opened', {
                  postId: id,
                  status: post.status,
                  canDelete: post.status === 'AVAILABLE',
                });
              setPostMenuOpen(true);
            },
          },
        ]}
      />
      <ScrollView
        className="flex-1"
        contentContainerStyle={isChatPreview ? { paddingBottom: insets.bottom } : undefined}
        contentInsetAdjustmentBehavior="never"
        showsVerticalScrollIndicator={false}
      >
        <PostGallery photos={post.photos} compact={isChatPreview || useSharedDetails} />
        {isChatPreview ? (
          <PostPreviewText title={post.title} opened={post.opened} description={post.description} />
        ) : useSharedDetails ? (
          <OtherPostDetails
            post={response}
            category={post.category}
            age={age}
            onMapPress={() => setMapOpen(true)}
            exchangeTimeLeft={activeNowExchange ? remainingMs : undefined}
            expiringSoon={activeNowExchange && remainingMs <= exchangeExpiryWarningMs}
            onAuthorPress={openAuthorProfile}
          />
        ) : (
          <>
            <View style={{ paddingHorizontal: 16, paddingTop: 16 }}>
              <Text
                accessibilityRole="header"
                className="font-sans text-title-2 font-bold text-object-boldest"
                style={{ includeFontPadding: false }}
              >
                {post.title}
              </Text>
              <Text
                className="mt-2 font-sans text-body-xs font-normal text-object-alternative"
                style={{ includeFontPadding: false }}
              >
                {post.location}
                {age ? ` · ${age}` : ''}
              </Text>
              <View
                style={{
                  marginTop: 8,
                  flexDirection: 'row',
                  flexWrap: 'wrap',
                  alignItems: 'center',
                  gap: 8,
                  minHeight: 20,
                }}
              >
                <DetailBadge>{statusLabel}</DetailBadge>
                <PostDetailCounts
                  requestCount={requestCount}
                  viewCount={post.viewCount}
                  className="ml-auto"
                />
              </View>
              <View style={{ marginTop: 20 }}>
                <DetailDivider />
              </View>
              <View className="mt-4 gap-3">
                <DetailField label="교환 희망" value={post.wanted} />
                <DetailField label="카테고리" value={post.category} />
                <DetailField label="상품상태" value={post.condition} />
              </View>
              <Text
                className="my-6 font-sans text-body-md font-normal text-object-bold"
                style={{ includeFontPadding: false }}
              >
                {post.description || '등록된 상세 설명이 없어요.'}
              </Text>
              {!!post.tags?.length && (
                <View
                  style={{
                    flexDirection: 'row',
                    flexWrap: 'wrap',
                    gap: 8,
                    marginBottom: 24,
                  }}
                >
                  {post.tags?.map((tag) => (
                    <DetailBadge key={tag}>{`#${tag}`}</DetailBadge>
                  ))}
                </View>
              )}
              <DetailDivider />
              <Text
                accessibilityRole="header"
                className="mb-3 mt-4 font-sans text-label-md font-semibold text-object-boldest"
              >
                교환 장소
              </Text>
              <View
                style={{
                  height: 120,
                  overflow: 'hidden',
                  borderRadius: 16,
                  borderWidth: 1,
                  borderColor: 'rgba(0,0,0,0.08)',
                  backgroundColor: '#F3F4F6',
                }}
              >
                {post.locationPoint ? (
                  <MapCanvas point={post.locationPoint} preview />
                ) : (
                  <View className="flex-1 items-center justify-center">
                    <Text className="font-sans text-[13px] text-[#99A1AF]">
                      등록된 위치 좌표가 없어요.
                    </Text>
                  </View>
                )}
                {!!post.locationPoint && <MapPreviewButton onPress={() => setMapOpen(true)} />}
              </View>
              <View className="mt-3 gap-3">
                <DetailField label="위치" value={post.location} />
                {!!post.locationDetail && (
                  <DetailField label="상세 주소" value={post.locationDetail} />
                )}
              </View>
            </View>
            <View style={{ marginTop: 24, height: 6, backgroundColor: '#F3F4F6' }} />
            <PostAuthorRow
              userId={post.author.userId}
              isMine
              nickname={authorName}
              completedCount={post.author.completedCount}
              onPress={openAuthorProfile}
            />
          </>
        )}
      </ScrollView>
      {!isChatPreview && (
        <View
          style={{
            backgroundColor: '#FFFFFF',
            paddingHorizontal: 16,
            paddingTop: 10,
            paddingBottom: 10 + Math.max(34, insets.bottom),
            flexShrink: 0,
          }}
        >
          <Button
            hierarchy="accent"
            size="lg"
            labelWeight="bold"
            className="self-stretch !rounded-12"
            disabled={actionDisabled}
            onPress={() => {
              if (post.isMine) {
                router.push({
                  pathname: '/post/received-requests/[postId]',
                  params: { postId: String(post.id) },
                });
              } else if (canOpenExchangeSheet) setExchangeSheetOpen(true);
              else if (post.chatRoomId) {
                router.push({ pathname: '/chat/[id]', params: { id: String(post.chatRoomId) } });
              }
            }}
          >
            {actionLabel}
          </Button>
        </View>
      )}
      <BottomSheet
        visible={canOpenExchangeSheet && exchangeSheetOpen}
        onRequestClose={closeExchangeSheet}
        onDismiss={() => {
          const pathname = pendingExchangeRoute.current;
          pendingExchangeRoute.current = null;
          if (pathname) router.push({ pathname, params: { id } });
        }}
      >
        <View className="pt-2">
          <ListItem
            label="새로 작성하기"
            leading={{ type: 'icon', icon: PencilSimpleIcon }}
            trailing="chevronRight"
            onPress={() => openExchangeRoute('/post/request')}
          />
          <ListItem
            label="내 교환글에서 고르기"
            leading={{ type: 'icon', icon: ListBulletsIcon }}
            trailing="chevronRight"
            onPress={() => openExchangeRoute('/post/select-offer')}
          />
        </View>
        <View className="py-2.5">
          <Button
            hierarchy="secondary"
            size="lg"
            className="self-stretch"
            onPress={closeExchangeSheet}
          >
            닫기
          </Button>
        </View>
      </BottomSheet>
      <BottomSheet
        visible={!post.isMine && postMenuOpen}
        minimumBottomInset={34}
        onRequestClose={closePostMenu}
        onDismiss={() => {
          const action = pendingOtherPostAction.current;
          pendingOtherPostAction.current = null;
          action?.();
        }}
      >
        <View className="pt-2">
          <ListItem
            label="신고하기"
            leading={{ type: 'icon', icon: SirenIcon, color: semantic.object.bolder }}
            trailing="chevronRight"
            onPress={() =>
              closeOtherPostMenuAndRun(() =>
                router.push({ pathname: '/post/report', params: { id, fromChat } }),
              )
            }
          />
        </View>
        <View className="pb-2 pt-3">
          <Button hierarchy="secondary" className="self-stretch" onPress={closePostMenu}>
            닫기
          </Button>
        </View>
      </BottomSheet>
      {isChatPreview && post.isMine && (
        <ChatPostEditSheet
          visible={postMenuOpen}
          onClose={closePostMenu}
          onEdit={() => {
            if (post.status !== 'AVAILABLE') {
              Alert.alert('교환글 수정', postEditLockedMessage);
              return;
            }
            if (Platform.OS === 'ios') pendingChatPostEdit.current = true;
            closePostMenu();
            if (Platform.OS !== 'ios')
              router.push({ pathname: '/post/edit/[id]', params: { id, fromChat: '1' } });
          }}
          onDismiss={() => {
            if (!pendingChatPostEdit.current) return;
            pendingChatPostEdit.current = false;
            router.push({ pathname: '/post/edit/[id]', params: { id, fromChat: '1' } });
          }}
        />
      )}
      <Modal
        visible={!isChatPreview && post.isMine && postMenuOpen}
        transparent
        animationType="fade"
        statusBarTranslucent
        navigationBarTranslucent
        onRequestClose={closePostMenu}
        onDismiss={() => {
          const title = pendingCompleteTitle.current;
          if (title !== null) {
            pendingCompleteTitle.current = null;
            router.push({ pathname: '/me/complete-exchange', params: { postId: id, title } });
          }
          if (deleteInProgress.current !== 'closing') return;
          deleteInProgress.current = 'confirming';
          setDeletePhase('confirming');
        }}
      >
        <View className="flex-1 justify-end">
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="게시글 메뉴 닫기"
            className="absolute inset-0"
            style={{ backgroundColor: '#00000070' }}
            onPress={closePostMenu}
          />
          <View
            accessibilityViewIsModal
            style={{
              backgroundColor: '#FFFFFF',
              borderTopLeftRadius: 24,
              borderTopRightRadius: 24,
              overflow: 'hidden',
              paddingBottom: Math.max(34, insets.bottom),
            }}
          >
            <View style={{ height: 12, alignItems: 'center', justifyContent: 'flex-end' }}>
              <View
                style={{ width: 48, height: 4, borderRadius: 2, backgroundColor: '#000D4B25' }}
              />
            </View>
            <View style={{ paddingHorizontal: 16, paddingTop: 8, overflow: 'hidden' }}>
              {[
                {
                  action: 'edit',
                  label: '수정하기',
                  icon: PencilSimpleIcon,
                  color: '#232531',
                  iconColor: '#00051E8D',
                  disabled: post.status !== 'AVAILABLE',
                  disabledMessage: postEditLockedMessage,
                },
                {
                  action: 'complete',
                  label: '교환 완료로 바꾸기',
                  icon: ArrowsClockwiseIcon,
                  color: '#232531',
                  iconColor: '#00051E8D',
                  disabled: false,
                  disabledMessage: undefined,
                },
                {
                  action: 'delete',
                  label: '삭제하기',
                  icon: TrashIcon,
                  color: '#EC0042',
                  iconColor: '#EC0042',
                  disabled: post.status !== 'AVAILABLE',
                  disabledMessage: postDeleteLockedMessage,
                },
              ]
                .filter(({ action }) => action !== 'complete' || post.status !== 'COMPLETED')
                .map(
                  ({
                    action,
                    label,
                    icon: ActionIcon,
                    color,
                    iconColor,
                    disabled,
                    disabledMessage,
                  }) => (
                    <Pressable
                      key={label}
                      accessibilityRole="button"
                      accessibilityState={{ disabled: disabled || deleteBusy }}
                      accessibilityHint={disabled ? disabledMessage : undefined}
                      disabled={disabled || deleteBusy}
                      onPress={() => {
                        if (action === 'delete') {
                          requestDelete();
                          return;
                        }
                        setPostMenuOpen(false);
                        if (action === 'complete') {
                          if (Platform.OS === 'ios') pendingCompleteTitle.current = post.title;
                          else {
                            router.push({
                              pathname: '/me/complete-exchange',
                              params: { postId: id, title: post.title },
                            });
                          }
                          return;
                        }
                        router.push({
                          pathname: '/post/edit/[id]',
                          params: { id: String(post.id) },
                        });
                      }}
                      style={{
                        height: 48,
                        flexDirection: 'row',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        overflow: 'hidden',
                      }}
                    >
                      {({ pressed }) => (
                        <>
                          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 8 }}>
                            <ActionIcon size={20} color={disabled ? '#99A1AF' : iconColor} />
                            <View>
                              <Text
                                style={{
                                  fontFamily: 'Pretendard',
                                  color: disabled ? '#99A1AF' : color,
                                  fontSize: 16,
                                  lineHeight: 22,
                                  letterSpacing: -0.16,
                                  includeFontPadding: false,
                                  transform: [{ translateY: -1.4 }],
                                }}
                              >
                                {label}
                              </Text>
                              {disabled && (
                                <Text className="font-sans text-[12px] leading-4 text-[#6A7282]">
                                  {disabledMessage}
                                </Text>
                              )}
                            </View>
                          </View>
                          <CaretRightIcon size={20} color="#000A3161" />
                          <InteractionLayer pressed={pressed} color="#000212D1" />
                        </>
                      )}
                    </Pressable>
                  ),
                )}
            </View>
            <View style={{ height: 72, paddingHorizontal: 16, paddingTop: 12, paddingBottom: 8 }}>
              <Pressable
                accessibilityRole="button"
                onPress={closePostMenu}
                disabled={deleteBusy}
                style={{
                  height: 52,
                  borderRadius: 16,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: '#00264E0D',
                  overflow: 'hidden',
                }}
              >
                {({ pressed }) => (
                  <>
                    <Text
                      style={{
                        fontFamily: 'Pretendard',
                        color: '#000419AA',
                        fontSize: 18,
                        lineHeight: 24,
                        letterSpacing: -0.18,
                        includeFontPadding: false,
                        transform: [{ translateY: -1.2 }],
                      }}
                    >
                      닫기
                    </Text>
                    <InteractionLayer pressed={pressed} color="#000212D1" />
                  </>
                )}
              </Pressable>
            </View>
          </View>
        </View>
      </Modal>
      <PostDeleteConfirmModal
        visible={deletePhase === 'confirming'}
        onConfirm={() => void confirmDelete()}
        onCancel={cancelDelete}
      />
      {showReportToast && (
        <View
          pointerEvents="none"
          className="absolute left-2 right-2"
          style={{ bottom: Math.max(114, insets.bottom + 72) }}
        >
          <Toast title="신고를 완료했어요." className="bg-[#2E303D]" />
        </View>
      )}
      <Modal
        visible={mapOpen}
        animationType="slide"
        presentationStyle="fullScreen"
        onRequestClose={() => setMapOpen(false)}
      >
        <View className="flex-1 bg-white">
          {mapOpen && post.locationPoint && <MapCanvas point={post.locationPoint} placeDetail />}
          <TopNavigation
            type="screen"
            onBack={() => setMapOpen(false)}
            className="absolute inset-x-0 top-0"
          />
          <View
            className="absolute inset-x-0 bottom-0 overflow-hidden rounded-t-24 bg-white"
            style={{ paddingBottom: Math.max(34, insets.bottom) }}
          >
            <View className="h-3 items-center justify-end">
              <View className="h-1 w-12 rounded-max bg-object-subtlest" />
            </View>
            <PlaceSummary
              name={post.location}
              address={post.place.regionName}
              className="min-h-[82px]"
            />
          </View>
        </View>
      </Modal>
    </View>
  );
}
