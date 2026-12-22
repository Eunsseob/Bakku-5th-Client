import { Button, CheckboxMark, IconButton } from '@/shared/components';
import { useQuery } from '@tanstack/react-query';
import { router, Stack, useFocusEffect } from 'expo-router';
import { openBrowserAsync } from 'expo-web-browser';
import { CaretLeftIcon } from 'phosphor-react-native/src/icons/CaretLeft';
import { CaretRightIcon } from 'phosphor-react-native/src/icons/CaretRight';
import { useCallback, useState } from 'react';
import { Alert, BackHandler, Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { getTerms, termsUrl } from '@/features/auth/api/terms';
import { useSignupStore } from '@/features/auth/store/useSignupStore';
import Profile from './profile';
import { runAsync } from '@/shared/utils/runAsync';

const font = { fontFamily: 'Pretendard', includeFontPadding: false };
const SIGNUP_TERMS = [
  { key: 'AGE_14', linkKey: null, title: '만 14세 이상입니다', required: true },
  { key: 'SERVICE', linkKey: 'SERVICE', title: '서비스 이용약관', required: true },
  {
    key: 'PRIVACY_COLLECTION',
    linkKey: 'PRIVACY_POLICY',
    title: '개인정보 수집 · 이용',
    required: true,
  },
  { key: 'GENDER', linkKey: 'GENDER', title: '성별 정보 수집 · 이용', required: false },
  { key: 'MARKETING', linkKey: 'MARKETING', title: '광고성 정보 수신 동의', required: false },
] as const;

export default function Terms() {
  const [step, setStep] = useState<'terms' | 'profile'>('terms');
  useFocusEffect(
    useCallback(() => {
      if (step !== 'profile') return;
      const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
        setStep('terms');
        return true;
      });
      return () => subscription.remove();
    }, [step]),
  );
  const insets = useSafeAreaInsets();
  const { agreedTermIds, toggleTerm, setAgreedTermIds, setAgreements } = useSignupStore();
  const termsQuery = useQuery({
    queryKey: ['terms'],
    queryFn: ({ signal }) => getTerms(signal),
  });
  const publishedTerms = termsQuery.data ?? [];
  const serverTerms = publishedTerms
    .filter((term) => term.signupConsent === 'REQUIRED' || term.signupConsent === 'OPTIONAL')
    .map((term) => ({
      ...term,
      id: `${term.termsType}:${term.version}`,
    }));
  const terms = SIGNUP_TERMS.map(({ key, linkKey, title, required }) => {
    const serverTerm = serverTerms.find((term) => term.termsType === key);
    const linkTerm = publishedTerms.find((term) => term.termsType === linkKey);
    return {
      key,
      id: serverTerm?.id ?? `local:${key}`,
      title,
      required,
      serverTerm,
      url: linkKey ? termsUrl(linkKey, linkTerm?.url) : null,
    };
  });
  const hasRequiredServerTerms = terms.every(
    (term) => !term.required || term.serverTerm !== undefined,
  );
  const allChecked = terms.length > 0 && terms.every((term) => agreedTermIds.includes(term.id));
  const canContinue =
    hasRequiredServerTerms &&
    !termsQuery.isFetching &&
    !termsQuery.isError &&
    terms.every((term) => !term.required || agreedTermIds.includes(term.id));

  const openTerm = async (url: string | null) => {
    await runAsync(
      async () => {
        if (!url) throw new Error('Invalid terms URL');
        await openBrowserAsync(url);
      },
      {
        onError: () => {
          Alert.alert('약관 본문을 열 수 없어요', '잠시 후 다시 시도해 주세요.');
        },
      },
    );
  };

  const continueToProfile = () => {
    if (!canContinue) return;
    const genderConsent = terms.some(
      ({ key, id }) => key === 'GENDER' && agreedTermIds.includes(id),
    );
    setAgreements(
      terms.flatMap(({ serverTerm, id }) =>
        serverTerm
          ? [
              {
                termsType: serverTerm.termsType,
                version: serverTerm.version,
                agreed: agreedTermIds.includes(id),
              },
            ]
          : [],
      ),
      genderConsent,
    );
    setStep('profile');
  };

  if (step === 'profile') return <Profile onBack={() => setStep('terms')} />;

  return (
    <View
      className="flex-1 bg-white"
      style={{
        paddingTop: insets.top,
        paddingLeft: insets.left,
        paddingRight: insets.right,
      }}
    >
      <Stack.Screen options={{ headerShown: false }} />
      <View
        className="items-center justify-center"
        style={{ height: Math.max(44, 92 - insets.top) }}
      >
        <Text
          style={font}
          className="text-center font-sans text-label-lg font-semibold text-object-bolder"
        >
          이용 약관
        </Text>
        <IconButton
          icon={CaretLeftIcon}
          accessibilityLabel="뒤로가기"
          onPress={() => router.back()}
          className="absolute left-4 h-11 w-6 self-center"
        />
      </View>
      <ScrollView
        className="flex-1"
        style={{ minHeight: 0 }}
        contentContainerStyle={{
          flexGrow: 1,
          paddingHorizontal: 20,
          paddingTop: 32,
          paddingBottom: 24,
        }}
        showsVerticalScrollIndicator={false}
      >
        <Text
          style={{ includeFontPadding: false, transform: [{ translateY: -1.2 }] }}
          className="w-full max-w-[335px] font-sans text-title-4 font-bold text-object-bold"
        >
          {'서비스 이용을 위해\n약관에 동의해 주세요.'}
        </Text>
        <View className="min-h-8 flex-1" />
        {termsQuery.isPending ? (
          <Text style={font} accessibilityLiveRegion="polite">
            약관을 불러오는 중이에요.
          </Text>
        ) : termsQuery.isError || !hasRequiredServerTerms ? (
          <View className="gap-2">
            <Text style={font}>약관 목록을 불러오지 못했어요.</Text>
            <Button onPress={() => void termsQuery.refetch()}>다시 시도</Button>
          </View>
        ) : (
          <View className="w-full">
            <Pressable
              accessibilityRole="checkbox"
              accessibilityLabel="약관 전체 동의"
              accessibilityState={{ checked: allChecked }}
              onPress={() => setAgreedTermIds(allChecked ? [] : terms.map((term) => term.id))}
              className="min-h-11 flex-row items-center gap-2.5"
            >
              <CheckboxMark hierarchy="accent" status={allChecked ? 'checked' : 'unchecked'} />
              <Text style={font} className="flex-1 text-label-lg text-object-bolder">
                약관 전체 동의
              </Text>
            </Pressable>
            <View>
              {terms.map((term) => (
                <View key={term.id}>
                  <View className="flex-row items-center">
                    <Pressable
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: agreedTermIds.includes(term.id) }}
                      onPress={() => toggleTerm(term.id)}
                      className="min-h-11 flex-1 flex-row items-center gap-2.5"
                    >
                      <CheckboxMark
                        hierarchy="accent"
                        status={agreedTermIds.includes(term.id) ? 'checked' : 'unchecked'}
                      />
                      <Text style={font} className="flex-1 text-label-lg text-object-bolder">
                        <Text className={term.required ? 'text-violet-500' : 'text-gray-300'}>
                          ({term.required ? '필수' : '선택'})
                        </Text>
                        {` ${term.title}`}
                      </Text>
                    </Pressable>
                    {term.url && (
                      <IconButton
                        icon={CaretRightIcon}
                        size="lg"
                        hierarchy="tertiary"
                        accessibilityLabel={`${term.title} 내용 보기`}
                        onPress={() => void openTerm(term.url)}
                        className="h-11 w-5 items-center justify-center self-center"
                      />
                    )}
                  </View>
                </View>
              ))}
            </View>
          </View>
        )}
      </ScrollView>
      <View className="shrink-0 bg-white px-4 pt-2.5" style={{ paddingBottom: insets.bottom + 10 }}>
        <Button
          hierarchy="primary"
          size="lg"
          disabled={!canContinue}
          onPress={continueToProfile}
          className="self-stretch"
        >
          계속하기
        </Button>
      </View>
    </View>
  );
}
