import { Button, Icon, SearchListResult, TopNavigation, Loading } from '@/shared/components';
import { WarningCircleIcon } from 'phosphor-react-native/src/icons/WarningCircle';
import {
  PlaceSearchConnectionError,
  searchPlaces,
  PLACE_SEARCH_MAX_LENGTH,
  PLACE_SEARCH_MIN_LENGTH,
  type PlaceResult,
} from '../api/placeSearch';
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { FlatList, Keyboard, Text, type TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

type Place = PlaceResult;
type Props = {
  initialQuery: string;
  modalShown: boolean;
  onBack: () => void;
  onSelect: (place: Place) => void;
};

export default function LocationSearch({ initialQuery, modalShown, onBack, onSelect }: Props) {
  const insets = useSafeAreaInsets();
  const searchInput = useRef<ComponentRef<typeof TextInput>>(null);
  useEffect(() => {
    if (!modalShown) return;
    const frame = requestAnimationFrame(() => searchInput.current?.focus());
    return () => cancelAnimationFrame(frame);
  }, [modalShown]);
  const [query, setQuery] = useState(initialQuery);
  const [remoteResults, setRemoteResults] = useState<Place[]>([]);
  const [loading, setLoading] = useState(false);
  const [status, setStatus] = useState<'empty' | 'error' | 'connectionError' | null>(null);
  const connectionFailed = status === 'connectionError';
  const request = useRef(0);
  const text = query.trim();
  const results = remoteResults;
  const [submission, setSubmission] = useState(0);
  const canSearch =
    text.length >= PLACE_SEARCH_MIN_LENGTH && text.length <= PLACE_SEARCH_MAX_LENGTH;
  const search = () => {
    Keyboard.dismiss();
    if (!canSearch) return;
    setStatus(null);
    setLoading(true);
    setSubmission((count) => count + 1);
  };
  useEffect(() => {
    if (!modalShown || !canSearch) return;
    const controller = new AbortController();
    const id = ++request.current;
    const timer = setTimeout(() => {
      setLoading(true);
      setStatus(null);
      void searchPlaces(text, controller.signal)
        .then((places) => {
          if (id !== request.current || controller.signal.aborted) return;
          setRemoteResults(places);
          if (!places.length) setStatus('empty');
        })
        .catch((error: unknown) => {
          if (id !== request.current || controller.signal.aborted) return;
          setRemoteResults([]);
          setStatus(error instanceof PlaceSearchConnectionError ? 'connectionError' : 'error');
        })
        .finally(() => {
          if (id === request.current && !controller.signal.aborted) setLoading(false);
        });
    }, 400);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [canSearch, modalShown, submission, text]);

  return (
    <View
      className="flex-1 bg-white"
      style={{
        paddingBottom: insets.bottom,
        paddingLeft: insets.left,
        paddingRight: insets.right,
      }}
    >
      <TopNavigation
        type="searchField"
        onBack={onBack}
        search={{
          clearIcon: 'x',
          inputRef: searchInput,
          leadingIconVisible: true,
          className: '!bg-[#00264E0D]',
          accessibilityLabel: '장소 검색',
          placeholder: '장소, 지하철, 주소 검색',
          placeholderTextColor: '#000A3161',
          value: query,
          onSubmitEditing: search,
          onChangeText: (text) => {
            if (text.trim() === query.trim()) {
              setQuery(text);
              return;
            }
            request.current++;
            setQuery(text);
            setRemoteResults([]);
            setStatus(null);
            setLoading(false);
          },
        }}
      />
      <View style={{ height: 8, backgroundColor: '#FFFFFF' }} />
      <FlatList
        style={{ flex: 1 }}
        data={results}
        keyExtractor={(item) => item.id}
        keyboardShouldPersistTaps="handled"
        keyboardDismissMode="on-drag"
        showsVerticalScrollIndicator={false}
        contentContainerStyle={{ paddingBottom: 24 }}
        ItemSeparatorComponent={() => (
          <View style={{ height: 1, marginHorizontal: 16, backgroundColor: '#E5E7EB' }} />
        )}
        ListFooterComponent={
          results.length > 0 ? (
            <View style={{ height: 1, marginHorizontal: 16, backgroundColor: '#E5E7EB' }} />
          ) : undefined
        }
        renderItem={({ item }) => (
          <SearchListResult
            title={item.name}
            description={item.address}
            placeType={item.category}
            trailing="arrowUpRight"
            accessibilityLabel={[item.name, item.address, item.category].filter(Boolean).join(', ')}
            onPress={() => {
              Keyboard.dismiss();
              onSelect(item);
            }}
          />
        )}
        ListEmptyComponent={
          loading ? (
            <Loading inline className="py-8" />
          ) : status ? undefined : (
            <Text className="px-4 py-8 text-center font-sans text-[14px] text-[#99A1AF]">
              {text && !canSearch
                ? '검색어를 2~30자로 입력해 주세요.'
                : '장소명이나 주소를 입력해 주세요.'}
            </Text>
          )
        }
      />
      {!loading && !results.length && status === 'empty' && (
        <View pointerEvents="none" className="absolute inset-0 justify-center px-4">
          <Text
            accessibilityLiveRegion="polite"
            className="text-center font-sans text-[16px] leading-[22px] text-[#000A3161]"
            style={{ includeFontPadding: false, letterSpacing: -0.16 }}
          >
            일치하는 장소가 없어요.
          </Text>
        </View>
      )}
      {!loading && (connectionFailed || status === 'error') && (
        <View pointerEvents="box-none" className="absolute inset-0 justify-center">
          <View
            className="items-center justify-center gap-4 px-4"
            style={{ minHeight: connectionFailed ? 248 : 226 }}
          >
            <Icon icon={WarningCircleIcon} size="5xl" weight="fill" color="#000D4B25" />
            <View accessibilityLiveRegion="polite">
              <Text
                className="text-center font-sans text-[15px] leading-6 text-[#2E303D]"
                style={{ includeFontPadding: false }}
              >
                {connectionFailed ? '인터넷에 연결할 수 없어요.' : '장소를 불러오지 못했어요.'}
              </Text>
              <Text
                className="text-center font-sans text-[14px] leading-[22px] text-[#00051E8D]"
                style={{ includeFontPadding: false }}
              >
                {connectionFailed
                  ? 'Wi-Fi 또는 모바일 데이터 연결 상태를 확인한 후\n다시 시도해 주세요.'
                  : '잠시 후 다시 시도해 주세요.'}
              </Text>
            </View>
            <Button
              hierarchy="secondary"
              size="sm"
              className="min-w-[84px] self-center !bg-[#00264E0D]"
              onPress={search}
            >
              다시 시도
            </Button>
          </View>
        </View>
      )}
    </View>
  );
}
