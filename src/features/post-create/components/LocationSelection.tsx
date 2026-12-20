import { Chip, Icon } from '@/shared/components';
import { useAuthStore } from '@/shared/api/useAuthStore';
import { getHomeHubs, type HomeHub } from '@/features/home/api/homeRegion';
import { useQuery } from '@tanstack/react-query';
import { XIcon } from 'phosphor-react-native/src/icons/X';
import * as Location from 'expo-location';
import { MagnifyingGlassIcon } from 'phosphor-react-native/src/icons/MagnifyingGlass';
import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Keyboard,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { searchPlaces } from '../api/placeSearch';
import { getExchangeRegion } from '../utils/exchangeRegion';
import MapCanvas, { type MapPoint } from '@/features/home/components/MapCanvas';
import LocationSearch from './LocationSearch';
import { runAsync } from '@/shared/utils/runAsync';

type LocationSelectionProps = {
  initialLocation: string;
  initialDetail: string;
  initialPoint?: MapPoint;
  initialRegionName: string;
  onClose: () => void;
  onConfirm: (location: string, regionName: string, point: MapPoint) => void;
};

/**
 * 기기에서 좌표 → 주소를 찾는다. 못 찾으면 null (좌표 그대로 고를 수 있다).
 * 컴포넌트 밖에 둬서 try 가 있어도 React Compiler 가 화면을 최적화한다
 */
async function lookupDeviceAddress(
  point: { latitude: number; longitude: number },
  coordinateText: string,
) {
  try {
    // 위치 권한을 요청하지 않는다. iOS 는 권한 없이 주소를 찾을 수 있지만
    // Android 는 권한이 있어야 해서, Android 에서는 장소 검색으로 고르게 한다.
    if (Platform.OS === 'ios') {
      const [result] = await Location.reverseGeocodeAsync({
        latitude: point.latitude,
        longitude: point.longitude,
      });
      if (result) {
        const region = [
          ...new Set([result.region, result.city, result.district].filter(Boolean)),
        ].join(' ');
        const street = [result.street, result.streetNumber].filter(Boolean).join(' ');
        return {
          primary: [region, result.name || street].filter(Boolean).join(' ') || coordinateText,
          secondary: [region, street].filter(Boolean).join(' ') || coordinateText,
          regionName: getExchangeRegion([region, result.subregion].filter(Boolean).join(' ')),
          ready: true,
        };
      }
    }
  } catch {
    // Coordinates remain selectable when the device address lookup fails.
  }
  return null;
}

export default function LocationSelection({
  initialLocation,
  initialDetail,
  initialPoint,
  initialRegionName,
  onClose,
  onConfirm,
}: LocationSelectionProps) {
  const insets = useSafeAreaInsets();
  const sessionId = useAuthStore((state) => state.sessionId);
  const hubs = useQuery({
    queryKey: ['home-hubs', sessionId],
    queryFn: ({ signal }) => getHomeHubs(signal),
    staleTime: 5 * 60 * 1000,
  });
  const [point, setPoint] = useState<MapPoint>(
    initialPoint ?? { latitude: 37.5665, longitude: 126.978 },
  );
  const [query, setQuery] = useState('');
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchShown, setSearchShown] = useState(false);
  const closeSearch = () => {
    setSearchShown(false);
    setSearchOpen(false);
  };
  const [selectedHub, setSelectedHub] = useState('');
  const [searching, setSearching] = useState(false);
  const [moving, setMoving] = useState(false);
  const [showMapHint, setShowMapHint] = useState(true);
  const [address, setAddress] = useState({
    primary: initialLocation,
    secondary: initialDetail,
    regionName: initialRegionName,
    ready: !!initialPoint,
  });
  const [addressPending, setAddressPending] = useState(!initialPoint);
  const userSelected = useRef(false);
  const selectedPlace = useRef<{
    latitude: number;
    longitude: number;
    name: string;
    address: string;
    regionName?: string;
  } | null>(
    initialPoint && initialLocation
      ? { ...initialPoint, name: initialLocation, address: '', regionName: initialRegionName }
      : null,
  );
  const searchRequest = useRef(0);

  useEffect(() => {
    let active = true;
    const timer = setTimeout(() => {
      void (async () => {
        const coordinateText = `${point.latitude.toFixed(5)}, ${point.longitude.toFixed(5)}`;
        const next = (await lookupDeviceAddress(
          { latitude: point.latitude, longitude: point.longitude },
          coordinateText,
        )) ?? {
          primary: '지도에서 선택한 위치',
          secondary: coordinateText,
          regionName: '',
          ready: true,
        };
        if (active) {
          const place = selectedPlace.current;
          if (
            place &&
            Math.abs(place.latitude - point.latitude) < 0.00001 &&
            Math.abs(place.longitude - point.longitude) < 0.00001
          ) {
            next.primary = place.name;
            if (place.address) next.secondary = place.address;
            next.regionName =
              place.regionName || next.regionName || getExchangeRegion(place.address);
          }
          setAddress(next);
          setAddressPending(false);
        }
      })();
    }, 350);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [point.latitude, point.longitude]);

  const selectPoint = (coordinate: MapPoint) => {
    setMoving(false);
    if (point.latitude === coordinate.latitude && point.longitude === coordinate.longitude) return;
    userSelected.current = true;
    setPoint(coordinate);
    setAddressPending(true);
  };
  const selectHub = async (hub: HomeHub) => {
    if (Platform.OS === 'web') {
      Alert.alert(
        '장소 검색',
        '장소 검색과 네이버 지도는 iOS·Android 개발 빌드에서 사용할 수 있어요.',
      );
      return;
    }
    const request = ++searchRequest.current;
    userSelected.current = true;
    setSearching(true);
    Keyboard.dismiss();
    await runAsync(
      async () => {
        const [result] = await searchPlaces(hub.code === 'GUKJEON' ? '국제전자센터' : hub.name);
        if (request !== searchRequest.current) return;
        if (!result) {
          Alert.alert('검색 결과가 없어요', '도로명 주소나 지하철역 이름으로 다시 검색해 주세요.');
          return;
        }
        const coordinate = { latitude: hub.center.lat, longitude: hub.center.lng };
        selectedPlace.current = { ...result, ...coordinate, name: hub.name };
        setSelectedHub(hub.code);
        setAddress({
          primary: hub.name,
          secondary: result.address,
          regionName: result.regionName || getExchangeRegion(result.address),
          ready: true,
        });
        setMoving(false);
        setPoint(coordinate);
      },
      {
        onError: () => {
          if (request === searchRequest.current)
            Alert.alert('장소를 찾지 못했어요', '주소를 확인하고 다시 검색해 주세요.');
        },
        onFinally: () => {
          if (request === searchRequest.current) setSearching(false);
        },
      },
    );
  };

  const canConfirm =
    Platform.OS !== 'web' && address.ready && !addressPending && !moving && !searching;
  return (
    <View
      className="flex-1 bg-white"
      style={{ paddingLeft: insets.left, paddingRight: insets.right }}
    >
      <View style={{ height: Math.max(34, insets.top), backgroundColor: '#FFFFFF' }} />
      <View
        style={{
          height: 44,
          flexDirection: 'row',
          alignItems: 'center',
          paddingHorizontal: 16,
          backgroundColor: '#FFFFFF',
        }}
      >
        <Text
          className="font-sans"
          style={{
            position: 'absolute',
            left: 52,
            right: 52,
            textAlign: 'center',
            fontSize: 16,
            lineHeight: 22,
            fontWeight: '600',
            color: '#030712',
            includeFontPadding: false,
          }}
        >
          교환 장소 설정
        </Text>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="교환 장소 설정 닫기"
          onPress={onClose}
          hitSlop={10}
          style={{ width: 24, height: 24 }}
        >
          <Icon icon={XIcon} size="xl" weight="bold" color="#030712" />
        </Pressable>
      </View>
      <View style={{ height: 110, paddingHorizontal: 16, paddingTop: 8, paddingBottom: 12 }}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="장소, 지하철, 주소 검색 열기"
          onPress={() => setSearchOpen(true)}
          className="h-10 flex-row items-center gap-2 rounded-lg bg-[#F3F4F6] px-3"
        >
          <Icon icon={MagnifyingGlassIcon} size="lg" color="#99A1AF" />
          <Text
            numberOfLines={1}
            className={`flex-1 font-sans text-[16px] leading-[26px] ${query ? 'text-[#364153]' : 'text-[#99A1AF]'}`}
          >
            {query || '장소, 지하철, 주소 검색'}
          </Text>
          {searching && <ActivityIndicator size="small" color="#364153" />}
        </Pressable>
        <ScrollView
          horizontal
          style={{ height: 50, flexGrow: 0 }}
          showsHorizontalScrollIndicator={false}
          contentContainerStyle={{ gap: 8, paddingTop: 12 }}
          keyboardShouldPersistTaps="handled"
        >
          {hubs.isLoading && <ActivityIndicator size="small" />}
          {hubs.isError && !hubs.data && (
            <Chip size="sm" onPress={() => void hubs.refetch()}>
              거점 다시 불러오기
            </Chip>
          )}
          {hubs.data?.map((hub) => (
            <Chip
              key={hub.code}
              size="sm"
              hierarchy={selectedHub === hub.code ? 'primary' : 'secondary'}
              variant={selectedHub === hub.code ? 'solid' : 'outlined'}
              disabled={searching}
              onPress={() => {
                void selectHub(hub);
              }}
              className="!h-[38px] !px-3.5"
              style={{
                backgroundColor: selectedHub === hub.code ? '#364153' : '#FFFFFF',
                borderColor: '#D1D5DC',
              }}
            >
              {hub.name}
            </Chip>
          ))}
        </ScrollView>
      </View>
      <View className="flex-1 overflow-hidden">
        <MapCanvas
          point={point}
          centerSelection
          onSelect={selectPoint}
          onCameraMove={() => {
            setSelectedHub('');
            setShowMapHint(false);
            userSelected.current = true;
            setMoving(true);
          }}
        />
        {showMapHint && (
          <View
            pointerEvents="none"
            style={{
              position: 'absolute',
              left: 0,
              right: 0,
              top: '50%',
              marginTop: -90,
              alignItems: 'center',
              paddingHorizontal: 16,
            }}
          >
            <View
              style={{
                borderRadius: 8,
                backgroundColor: '#364153',
                paddingHorizontal: 12,
                paddingVertical: 7,
              }}
            >
              <Text
                className="font-sans"
                style={{
                  fontSize: 14,
                  lineHeight: 20,
                  letterSpacing: -0.14,
                  color: '#FFFFFF',
                  textAlign: 'center',
                  includeFontPadding: false,
                }}
              >
                지도를 움직여서 선택해보세요
              </Text>
            </View>
          </View>
        )}
      </View>
      <View
        style={{
          marginTop: -24,
          flexShrink: 0,
          borderTopLeftRadius: 24,
          borderTopRightRadius: 24,
          overflow: 'hidden',
          zIndex: 1,
          paddingHorizontal: 16,
          paddingTop: 16,
          backgroundColor: '#FFFFFF',
        }}
      >
        <View style={{ height: 44, flexShrink: 0, gap: 2, justifyContent: 'center' }}>
          <Text
            numberOfLines={1}
            className="text-center font-sans text-[16px] leading-[22px] text-[#364153]"
            style={{ letterSpacing: -0.16, includeFontPadding: false }}
          >
            {moving || addressPending ? '선택한 위치를 확인하고 있어요…' : address.primary}
          </Text>
          <Text
            numberOfLines={1}
            className="text-center font-sans text-[14px] leading-5 text-[#6A7282]"
            style={{ letterSpacing: -0.14, includeFontPadding: false }}
          >
            {moving || addressPending ? '지도를 멈추면 주소가 표시돼요' : address.secondary}
          </Text>
        </View>
        <View style={{ flexShrink: 0, paddingTop: 12, paddingBottom: 8 + insets.bottom }}>
          <Pressable
            accessibilityRole="button"
            accessibilityState={{ disabled: !canConfirm }}
            disabled={!canConfirm}
            onPress={() => {
              if (!address.regionName) {
                Alert.alert('지역을 확인할 수 없어요', '주소가 있는 장소를 검색해 선택해 주세요.');
                return;
              }
              onConfirm(address.primary, address.regionName, point);
            }}
            style={{
              height: 52,
              flexShrink: 0,
              borderRadius: 12,
              alignItems: 'center',
              justifyContent: 'center',
              backgroundColor: canConfirm ? '#364153' : '#D1D5DC',
            }}
          >
            <Text
              className="font-sans"
              style={{
                fontSize: 16,
                lineHeight: 22,
                letterSpacing: -0.16,
                color: canConfirm ? '#FFFFFF' : '#99A1AF',
                includeFontPadding: false,
              }}
            >
              선택 완료
            </Text>
          </Pressable>
        </View>
      </View>
      <Modal
        visible={searchOpen}
        animationType="slide"
        presentationStyle="fullScreen"
        onShow={() => setSearchShown(true)}
        onRequestClose={closeSearch}
      >
        {searchOpen && (
          <LocationSearch
            initialQuery={query}
            modalShown={searchShown}
            onBack={closeSearch}
            onSelect={(place) => {
              selectedPlace.current = place;
              searchRequest.current++;
              setSearching(false);
              setQuery(place.name);
              setSelectedHub('');
              selectPoint({ latitude: place.latitude, longitude: place.longitude });
              if (point.latitude === place.latitude && point.longitude === place.longitude) {
                setAddress({
                  primary: place.name,
                  secondary: place.address,
                  regionName: place.regionName || getExchangeRegion(place.address),
                  ready: true,
                });
                setAddressPending(false);
              }
              closeSearch();
            }}
          />
        )}
      </Modal>
    </View>
  );
}
