import { useQuery } from '@tanstack/react-query';
import { router } from 'expo-router';
import { openBrowserAsync } from 'expo-web-browser';
import { CaretRightIcon } from 'phosphor-react-native/src/icons/CaretRight';
import { useRef } from 'react';
import { ScrollView, View } from 'react-native';

import { getTerms, termsUrl } from '@/features/auth/api/terms';
import { MenuRow, TopNavigation } from '@/shared/components';

import { useToastMessage } from '../../hooks/useToastMessage';
import { ToastOverlay } from '../common/ToastOverlay';

// G-1-2. 설정 - 약관 및 정책 (2729:30740)
// Figma 는 서비스 이용약관 · 개인정보 처리방침(굵게, 카카오 벤치마킹) · 오픈소스 라이선스 3개만 보여준다.
// 누르면 TM-1 약관 목록에서 같은 termsType 의 url(최신 버전)을 앱 안 브라우저로 연다.
// 서버 주소를 쓸 수 없으면 공개 문서(노션)를 연다. 위치기반서비스 이용약관은 없음.

const POLICY_ROWS = [
  { termsType: 'SERVICE', label: '서비스 이용약관', emphasized: false },
  { termsType: 'PRIVACY_POLICY', label: '개인정보 처리방침', emphasized: true },
] as const;

export function TermsPolicyScreen() {
  const [toast, setToast] = useToastMessage();
  const terms = useQuery({
    queryKey: ['terms'],
    queryFn: ({ signal }) => getTerms(signal),
    retry: false,
  });
  const opening = useRef(false);

  const open = (termsType: string) => {
    if (opening.current) return;
    opening.current = true;
    const openLatest = async () => {
      // 아직 못 받았으면 서버 응답을 기다린다. 실패하면 data 가 없어서 공개 문서를 연다
      const list = terms.data ?? (await terms.refetch({ cancelRefetch: false })).data;
      const url = termsUrl(termsType, list?.find((term) => term.termsType === termsType)?.url);
      if (url) await openBrowserAsync(url);
    };
    openLatest()
      .catch(() => setToast('약관을 열지 못했어요'))
      .finally(() => {
        opening.current = false;
      });
  };

  return (
    <View className="flex-1 bg-surface-standard">
      <TopNavigation type="screen" title="약관 및 정책" onBack={() => router.back()} />
      <ScrollView contentContainerClassName="gap-2 pb-6 pt-4">
        {POLICY_ROWS.map((row) => (
          <MenuRow
            key={row.termsType}
            label={row.label}
            emphasized={row.emphasized}
            trailingIcon={CaretRightIcon}
            onPress={() => open(row.termsType)}
          />
        ))}
        {/* TODO: 오픈소스 라이선스 화면 */}
        <MenuRow
          label="오픈소스 라이선스"
          trailingIcon={CaretRightIcon}
          onPress={() => setToast('준비 중이에요')}
        />
      </ScrollView>
      <ToastOverlay message={toast} />
    </View>
  );
}
