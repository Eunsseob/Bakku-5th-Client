import { useAuthStore } from '@/shared/api/useAuthStore';
import { useNow } from '@/shared/hooks/useNow';
import { useTabReselect } from '@/shared/hooks/useTabReselect';
import {
  BottomSheet,
  Chip,
  EmptyState,
  Fab,
  ListItem,
  TopNavigation,
  Loading,
} from '@/shared/components';
import { useInfiniteQuery, useQuery } from '@tanstack/react-query';
import { AxiosError, isAxiosError } from 'axios';
import { router } from 'expo-router';
import type { IconProps } from 'phosphor-react-native';
import { WarningCircleIcon } from 'phosphor-react-native/src/icons/WarningCircle';
import { type ComponentRef, useCallback, useEffect, useRef, useState } from 'react';
import {
  FlatList,
  Pressable,
  RefreshControl,
  ScrollView,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { getHomePosts, homePostsKey } from '../api/homePosts';
import { getHomeHubs, readHomeRegion, saveHomeRegion } from '../api/homeRegion';
import ExchangePostCard from './ExchangePostCard';
import HomeHeader, { type ExchangeMode } from './HomeHeader';
import HomePostMenu from './HomePostMenu';

const font = { fontFamily: 'Pretendard', includeFontPadding: false };
const regionSheetMinimumBottomInset = 34;
const regionSheetHeaderHeight = 66;
const categories = new Map<string, 'CHARACTER' | 'IDOL' | 'SPORTS' | 'ETC'>([
  ['캐릭터', 'CHARACTER'],
  ['아이돌', 'IDOL'],
  ['스포츠', 'SPORTS'],
  ['기타', 'ETC'],
]);
const categoryLabels = [...categories.keys()];
const searchFilters = [
  { label: '전체', width: 57 },
  { label: '지금 교환', width: 84 },
  { label: '일반 교환', width: 84 },
  { label: '캐릭터', width: 69 },
  { label: '아이돌', width: 69 },
  { label: '스포츠', width: 69 },
] as const;
const writeButtonSize = 56;
const writeButtonScreenBottom = 106;
// BottomNavigation 탭 높이 (피그마 56)
const bottomTabBarHeight = 56;
const refreshScrollDistance = 48;

function PostSeparator() {
  return <View className="h-4" />;
}

function EmptyFeedIcon(props: IconProps) {
  return <WarningCircleIcon {...props} weight="fill" />;
}

export default function Home({ searchVisible = false }: { searchVisible?: boolean }) {
  const insets = useSafeAreaInsets();
  // The tab bar and its safe-area padding sit below the home screen.
  const writeButtonBottom = Math.max(
    16,
    writeButtonScreenBottom - bottomTabBarHeight - insets.bottom,
  );
  const [category, setCategory] = useState('전체');
  const [location, setLocation] = useState(readHomeRegion);
  const selectRegion = (region: string) => {
    setLocation(region);
    setRegionSheetVisible(false);
    saveHomeRegion(region);
  };
  const [regionSheetVisible, setRegionSheetVisible] = useState(false);
  const { height: windowHeight } = useWindowDimensions();
  const [query, setQuery] = useState('');
  const [debouncedKeyword, setDebouncedKeyword] = useState('');
  const [searchFilter, setSearchFilter] = useState<(typeof searchFilters)[number]['label']>('전체');
  const [mode, setMode] = useState<ExchangeMode | null>(null);
  const filterScrollRef = useRef<ComponentRef<typeof ScrollView>>(null);
  const accessToken = useAuthStore((state) => state.accessToken);
  const sessionId = useAuthStore((state) => state.sessionId);
  const hubs = useQuery({
    queryKey: ['home-hubs', sessionId],
    queryFn: ({ signal }) => getHomeHubs(signal),
    enabled: !searchVisible && Boolean(accessToken),
    staleTime: 5 * 60 * 1000,
  });
  // Earlier versions saved the display name. New selections save the server code.
  const selectedHub = hubs.data?.find((hub) => hub.code === location || hub.name === location);
  const locationLabel = selectedHub?.name ?? '전체';
  const [menu, setMenu] = useState<{ id: number; sessionId: number } | null>(null);
  const keyword = searchVisible ? query.replace(/\s/g, '').replace(/^#+/, '').toLowerCase() : '';
  const isSearching = searchVisible && Boolean(query.trim());
  const keywordLength = [...keyword].length;
  const invalidKeyword = isSearching && (keywordLength < 2 || keywordLength > 30);
  const waitingForKeyword = isSearching && keyword !== debouncedKeyword;
  useEffect(() => {
    if (!isSearching || invalidKeyword) return;
    const timer = setTimeout(() => setDebouncedKeyword(keyword), 300);
    return () => clearTimeout(timer);
  }, [isSearching, invalidKeyword, keyword]);

  const filters = {
    category: categories.get(searchVisible ? searchFilter : category),
    nowExchange: searchVisible || mode === null ? undefined : mode === '지금 교환',
    keyword: isSearching ? keyword : undefined,
    hub: searchVisible ? undefined : selectedHub?.code,
  };
  const canFetch =
    Boolean(accessToken) &&
    (searchVisible || location === '전체' || Boolean(hubs.data)) &&
    (!searchVisible || isSearching) &&
    !invalidKeyword &&
    !waitingForKeyword;
  const listKey = JSON.stringify([filters, searchFilter]);
  const hasScrolledAwayFromTop = useRef(false);
  useEffect(() => {
    hasScrolledAwayFromTop.current = false;
  }, [listKey, location, sessionId]);

  const posts = useInfiniteQuery({
    queryKey: [...homePostsKey, sessionId, filters],
    queryFn: ({ pageParam, signal }) => getHomePosts(filters, pageParam, signal),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (page, _pages, _cursor, cursors) =>
      page.hasNext && page.nextCursor && !cursors.includes(page.nextCursor)
        ? page.nextCursor
        : undefined,
    enabled: canFetch,
  });
  const uniquePosts = new Map(
    posts.data?.pages.flatMap((page) => page.content.map((post) => [post.id, post] as const)),
  );
  const visiblePosts = [...uniquePosts.values()].filter(
    (post) =>
      !invalidKeyword &&
      (searchFilter !== '지금 교환' || post.nowExchange) &&
      (searchFilter !== '일반 교환' || !post.nowExchange),
  );
  // 'n분 전' · '곧 만료'. 분 단위라 30초마다만 맞춘다 (예전엔 1초마다 홈 전체를 다시 그렸다)
  const now = useNow();
  const searchHasNoResults =
    isSearching &&
    !invalidKeyword &&
    !waitingForKeyword &&
    posts.isSuccess &&
    !posts.hasNextPage &&
    visiblePosts.length === 0;
  const homeHasNoResults =
    !searchVisible && posts.isSuccess && !posts.hasNextPage && visiblePosts.length === 0;
  const homeLoadFailed = !searchVisible && canFetch && posts.isError && visiblePosts.length === 0;
  const centerEmptyState = searchHasNoResults || homeHasNoResults || homeLoadFailed;
  const loadMore = () => {
    if (canFetch && posts.hasNextPage && !posts.isFetching)
      void posts.fetchNextPage({ cancelRefetch: false });
  };
  const refreshPosts = () => {
    if (!canFetch) return;
    void posts.refetch({ cancelRefetch: posts.isFetchingNextPage });
  };
  // 홈 탭을 다시 누르면 목록 맨 위로 올리고 새로 읽는다 (검색 화면은 탭 화면이 아니라 해당 없음)
  const listRef = useRef<FlatList<(typeof visiblePosts)[number]>>(null);
  useTabReselect(listRef, refreshPosts);
  const openWrite = () => router.push('/(main)/(post-create)/write');
  const resetFilters = () => {
    setCategory('전체');
    setMode(null);
  };

  const resetAndScrollFilters = useCallback(() => {
    setCategory('전체');
    setMode(null);
    filterScrollRef.current?.scrollTo({ x: 0, animated: true });
  }, []);

  const showHomeEmpty = homeLoadFailed || homeHasNoResults;
  let homeEmptyContent;
  if (homeLoadFailed) {
    const connectionFailed =
      isAxiosError(posts.error) && posts.error.code === AxiosError.ERR_NETWORK;
    homeEmptyContent = {
      title: connectionFailed ? '인터넷에 연결할 수 없어요.' : '게시글을 불러오지 못했어요.',
      description: connectionFailed
        ? 'Wi-Fi 또는 모바일 데이터 연결 상태를 확인한 후 다시 시도해 주세요.'
        : '잠시 후 다시 시도해 주세요.',
      action: {
        label: '다시 시도',
        onPress: posts.isFetchNextPageError ? loadMore : refreshPosts,
      },
    };
  } else if (homeHasNoResults) {
    if (mode) {
      homeEmptyContent = {
        title: `${mode} 중인 게시글이 없어요.`,
        description: '먼저 올려볼까요?',
        action: { label: '글쓰기', onPress: openWrite },
      };
    } else if (category !== '전체') {
      homeEmptyContent = {
        title: '조건에 맞는 게시글이 없어요',
        description: '다른 조건의 게시글을 찾아보세요.',
        action: {
          label: '전체 보기',
          onPress: resetAndScrollFilters,
        },
      };
    } else if (!selectedHub) {
      homeEmptyContent = {
        title: '아직 등록된 게시글이 없어요.',
        description: '게시글을 작성해 교환할 사람을 찾아보세요.',
        action: { label: '첫 게시글 올리기', onPress: openWrite },
      };
    } else {
      homeEmptyContent = {
        title: '이 지역에 등록된 게시글이 없어요.',
        description: '다른 지역에서 교환할 사람을 찾아보세요.',
        action: { label: '모든 지역에서 보기', onPress: () => selectRegion('전체') },
      };
    }
  }

  return (
    <View
      className="flex-1 bg-white"
      style={{
        paddingTop: insets.top,
        paddingLeft: insets.left,
        paddingRight: insets.right,
      }}
    >
      {searchVisible ? (
        <TopNavigation
          type="searchField"
          safeArea={false}
          onBack={() => router.back()}
          onClose={() => router.back()}
          search={{
            accessibilityLabel: '교환할 굿즈 검색',
            placeholder: '모든 지역에서 검색',
            placeholderTextColor: '#000A3161',
            autoFocus: true,
            value: query,
            onChangeText: setQuery,
          }}
        />
      ) : (
        <HomeHeader
          filterScrollRef={filterScrollRef}
          location={locationLabel}
          category={category}
          categories={categoryLabels}
          mode={mode}
          onRegionPress={() => setRegionSheetVisible(true)}
          onModeChange={(nextMode) => {
            setMode(nextMode);
            setCategory('전체');
          }}
          onResetFilters={resetFilters}
          onSearchPress={() => router.push('/search')}
          onNotificationsPress={() => router.push('/notifications')}
          onCategoryChange={(nextCategory) => {
            setCategory(nextCategory);
            setMode(null);
          }}
        />
      )}
      {searchVisible && keywordLength >= 2 && (
        <View className="h-12">
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            keyboardShouldPersistTaps="handled"
            contentContainerStyle={{ gap: 8, paddingHorizontal: 16, paddingVertical: 4 }}
          >
            {searchFilters.map(({ label, width }) => {
              const selected = searchFilter === label;
              return (
                <Chip
                  key={label}
                  hierarchy={selected ? 'primary' : 'secondary'}
                  accessibilityState={{ selected }}
                  className="!px-0"
                  style={{ width, backgroundColor: selected ? '#000212D1' : '#00264E0D' }}
                  onPress={() => setSearchFilter(label)}
                >
                  {label}
                </Chip>
              );
            })}
          </ScrollView>
        </View>
      )}
      {(!searchVisible || isSearching) && (
        <View className="flex-1">
          <FlatList
            ref={listRef}
            key={listKey}
            data={visiblePosts}
            // 썸네일 레이지 로딩: 화면 근처(앞뒤 3화면)만 그려서 안 보이는 사진까지 한꺼번에 받지 않는다
            initialNumToRender={6}
            maxToRenderPerBatch={6}
            windowSize={7}
            keyboardShouldPersistTaps="handled"
            keyExtractor={(post) => String(post.id)}
            ItemSeparatorComponent={PostSeparator}
            renderItem={({ item }) => (
              <ExchangePostCard
                post={item}
                now={now}
                accessToken={accessToken}
                onPress={() =>
                  router.push({ pathname: '/post/[id]', params: { id: String(item.id) } })
                }
                onMore={() => setMenu({ id: item.id, sessionId })}
              />
            )}
            onEndReached={() => {
              if (visiblePosts.length && !posts.isFetchNextPageError) loadMore();
            }}
            onEndReachedThreshold={0.5}
            onScroll={({ nativeEvent }) => {
              const offset = nativeEvent.contentOffset.y;
              if (offset >= refreshScrollDistance) {
                hasScrolledAwayFromTop.current = true;
              } else if (offset <= 1 && hasScrolledAwayFromTop.current) {
                hasScrolledAwayFromTop.current = false;
                refreshPosts();
              }
            }}
            scrollEventThrottle={32}
            alwaysBounceVertical
            refreshControl={
              canFetch ? (
                <RefreshControl
                  refreshing={posts.isRefetching && !posts.isFetchingNextPage}
                  onRefresh={refreshPosts}
                  tintColor="#2E2E33"
                  colors={['#2E2E33']}
                />
              ) : undefined
            }
            contentContainerStyle={{
              flexGrow: centerEmptyState ? 1 : undefined,
              justifyContent: centerEmptyState ? 'center' : undefined,
              paddingHorizontal: 16,
              paddingTop: centerEmptyState ? 0 : 8,
              paddingBottom: showHomeEmpty
                ? 0
                : searchVisible
                  ? insets.bottom + 16
                  : writeButtonBottom + writeButtonSize + 16,
            }}
            ListEmptyComponent={
              invalidKeyword ? (
                <Text style={font} className="py-12 text-center text-[14px] text-[#737380]">
                  검색어를 2~30자로 입력해 주세요. 공백과 앞의 #은 제외돼요.
                </Text>
              ) : !searchVisible && location !== '전체' && !hubs.data && hubs.isError ? (
                <ListItem label="거점 목록 다시 불러오기" onPress={() => void hubs.refetch()} />
              ) : waitingForKeyword ||
                posts.isLoading ||
                (!searchVisible && location !== '전체' && hubs.isLoading) ? (
                <Loading accessibilityLabel="게시글 불러오는 중" />
              ) : showHomeEmpty ? (
                <EmptyState className="!px-0" icon={EmptyFeedIcon} {...homeEmptyContent!} />
              ) : posts.isError && !posts.data ? (
                <Pressable accessibilityRole="button" onPress={() => void posts.refetch()}>
                  <Text style={font} className="py-12 text-center text-[14px] text-[#737380]">
                    교환 글을 불러오지 못했어요. 다시 시도
                  </Text>
                </Pressable>
              ) : searchHasNoResults ? (
                <Text
                  style={font}
                  className="text-center text-[16px] leading-[22px] tracking-[-0.16px] text-[#000A3161]"
                >
                  일치하는 게시글이 없어요.
                </Text>
              ) : (
                <Text style={font} className="py-12 text-center text-[14px] text-[#737380]">
                  {posts.hasNextPage
                    ? '불러온 글 중 조건에 맞는 글이 없어요.'
                    : isSearching
                      ? '검색 결과가 없어요.'
                      : '조건에 맞는 교환 글이 없어요.'}
                </Text>
              )
            }
            ListFooterComponent={
              !canFetch ? undefined : posts.isFetchingNextPage ? (
                <Loading inline className="py-4" />
              ) : !homeLoadFailed &&
                posts.hasNextPage &&
                (!visiblePosts.length || posts.isFetchNextPageError) ? (
                <Pressable accessibilityRole="button" onPress={loadMore}>
                  <Text style={font} className="py-4 text-center text-[14px] text-[#737380]">
                    {posts.isFetchNextPageError ? '다음 목록 다시 불러오기' : '다음 목록 보기'}
                  </Text>
                </Pressable>
              ) : undefined
            }
          />
          {!searchVisible && (
            <View className="absolute right-4" style={{ bottom: writeButtonBottom }}>
              <Fab accessibilityLabel="교환 글쓰기" onPress={openWrite} />
            </View>
          )}
        </View>
      )}
      {menu && menu.sessionId === sessionId && (
        <HomePostMenu postId={menu.id} sessionId={sessionId} onClose={() => setMenu(null)} />
      )}
      {!searchVisible && (
        <BottomSheet
          visible={regionSheetVisible}
          onRequestClose={() => setRegionSheetVisible(false)}
          backdropColor="#00000070"
          minimumBottomInset={regionSheetMinimumBottomInset}
          title="검색 위치 설정"
          titleWeight="bold"
        >
          <ScrollView
            style={{
              maxHeight:
                windowHeight -
                insets.top -
                regionSheetHeaderHeight -
                Math.max(insets.bottom, regionSheetMinimumBottomInset),
            }}
            contentContainerStyle={{ paddingBottom: 8 }}
            alwaysBounceVertical={false}
          >
            <ListItem
              label="모든 지역"
              leading={{ type: 'radio', checked: !selectedHub }}
              onPress={() => selectRegion('전체')}
            />
            {hubs.isLoading && <Loading inline className="py-4" />}
            {hubs.isError && !hubs.data && (
              <ListItem label="거점 목록 다시 불러오기" onPress={() => void hubs.refetch()} />
            )}
            {hubs.data?.map((hub) => (
              <ListItem
                key={hub.code}
                label={hub.name}
                leading={{ type: 'radio', checked: hub.code === selectedHub?.code }}
                onPress={() => selectRegion(hub.code)}
              />
            ))}
          </ScrollView>
        </BottomSheet>
      )}
    </View>
  );
}
