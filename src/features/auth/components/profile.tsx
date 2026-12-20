import { Button, Chip, TextField, TopNavigation } from '@/shared/components';
import { router, Stack } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Alert,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { GENDER_OPTIONS } from '@/constants/auth';
import {
  checkNicknameAvailability,
  nicknameCheckError,
  nicknameUnavailableMessage,
} from '@/features/auth/api/nicknameAvailability';
import { useSignupStore } from '@/features/auth/store/useSignupStore';
import {
  formatBirthDate,
  invalidNicknameCharactersMessage,
  validateBirthDate,
  validateNickname,
} from '@/features/auth/utils/profileValidation';

import { completeSignupFromDraft } from '../utils/completeSignupFromDraft';
import { enterMainAfterAuth } from '../utils/enterMainAfterAuth';
import { requestNotificationPermission } from '../utils/requestNotificationPermission';
import { runAsync } from '@/shared/utils/runAsync';

type ProfileProps = { onBack?: () => void };
type NicknameCheck = { nickname: string } & (
  { status: 'available' } | { status: 'unavailable' | 'failed'; message: string }
);

export default function Profile({ onBack }: ProfileProps) {
  const insets = useSafeAreaInsets();
  const { genderConsent, profile, setProfile } = useSignupStore();
  const [touched, setTouched] = useState({ nickname: false, birthDate: false });
  const [focused, setFocused] = useState<'nickname' | 'birthDate' | null>(null);
  const [nicknameCheck, setNicknameCheck] = useState<NicknameCheck | null>(null);
  const [nicknameRetry, setNicknameRetry] = useState(0);
  const pendingContinue = useRef(false);
  const submitting = useRef(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const nickname = profile.nickname.trim();
  const nicknameFormatError = validateNickname(profile.nickname);
  const currentCheck = nicknameCheck?.nickname === nickname ? nicknameCheck : null;
  const nicknameError =
    nicknameFormatError ?? (currentCheck?.status === 'unavailable' ? currentCheck.message : null);
  const birthDateError = validateBirthDate(profile.birthDate);
  const showNicknameError =
    nicknameError === invalidNicknameCharactersMessage ||
    (focused !== 'nickname' &&
      !!nicknameError &&
      (touched.nickname || currentCheck?.status === 'unavailable'));
  const showBirthDateError = focused !== 'birthDate' && touched.birthDate && !!birthDateError;

  const finishSignup = useCallback(async () => {
    if (submitting.current) return;
    submitting.current = true;
    setIsSubmitting(true);
    await runAsync(
      async () => {
        await completeSignupFromDraft();
        const allowed = await requestNotificationPermission();
        useSignupStore.getState().setNotificationsEnabled(allowed);
        enterMainAfterAuth();
      },
      {
        onError: (error: unknown) => {
          Alert.alert(
            '가입 완료 실패',
            error instanceof Error ? error.message : '다시 시도해 주세요.',
          );
        },
        onFinally: () => {
          submitting.current = false;
          setIsSubmitting(false);
        },
      },
    );
  }, []);

  const handleContinue = () => {
    if (submitting.current) return;
    Keyboard.dismiss();
    setFocused(null);
    setTouched({ nickname: true, birthDate: true });
    if (nicknameError || birthDateError) return;

    if (currentCheck?.status === 'available') {
      void finishSignup();
      return;
    }

    pendingContinue.current = true;
    if (currentCheck?.status === 'failed') {
      setNicknameCheck(null);
      setNicknameRetry((attempt) => attempt + 1);
    }
  };

  useEffect(() => {
    if (nicknameFormatError) return;

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      await runAsync(
        async () => {
          const result = await checkNicknameAvailability(nickname, controller.signal);
          if (controller.signal.aborted) return;
          setNicknameCheck(
            result.available
              ? { nickname, status: 'available' }
              : {
                  nickname,
                  status: 'unavailable',
                  message: nicknameUnavailableMessage(result.reason),
                },
          );
          if (pendingContinue.current) {
            pendingContinue.current = false;
            if (result.available) void finishSignup();
          }
        },
        {
          onError: (error: unknown) => {
            if (!controller.signal.aborted) {
              pendingContinue.current = false;
              setNicknameCheck({ nickname, status: 'failed', message: nicknameCheckError(error) });
            }
          },
        },
      );
    }, 500);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [finishSignup, nickname, nicknameFormatError, nicknameRetry]);

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      className="flex-1 bg-white"
      style={{
        paddingLeft: insets.left,
        paddingRight: insets.right,
      }}
    >
      <Stack.Screen options={{ headerShown: false }} />
      <TopNavigation
        type="screen"
        title="프로필 설정"
        onBack={() => {
          if (submitting.current) return;
          pendingContinue.current = false;
          Keyboard.dismiss();
          if (onBack) onBack();
          else router.back();
        }}
      />
      <ScrollView
        className="flex-1"
        style={{ minHeight: 0 }}
        contentContainerStyle={{
          paddingHorizontal: 16,
          paddingTop: 32,
          paddingBottom: 24,
        }}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View className="w-full">
          <Text
            accessibilityRole="header"
            style={{ includeFontPadding: false }}
            className="font-sans text-title-4 font-bold text-object-bold"
          >
            어떻게 불러드릴까요?
          </Text>
          <View className="mt-10">
            <TextField
              label="닉네임"
              accessibilityLabel="닉네임"
              placeholder="사용하실 닉네임을 입력하세요"
              readOnly={isSubmitting}
              value={profile.nickname}
              onChangeText={(value) => {
                if (value !== profile.nickname) pendingContinue.current = false;
                if (value.trim() !== nickname) setNicknameCheck(null);
                setProfile({ ...profile, nickname: value });
              }}
              onFocus={() => setFocused('nickname')}
              onBlur={() => {
                setFocused((field) => (field === 'nickname' ? null : field));
                setTouched((value) => ({ ...value, nickname: true }));
              }}
              autoCapitalize="none"
              autoCorrect={false}
              returnKeyType="done"
              error={showNicknameError ? (nicknameError ?? true) : undefined}
              helperText={
                !nicknameFormatError && currentCheck?.status === 'available'
                  ? '사용할 수 있는 닉네임이에요'
                  : undefined
              }
            />
            {/* 중복 확인 요청이 실패하면 눌러서 다시 확인한다. TextField 헬퍼 위치(입력칸 아래 8)에 맞춘다 */}
            {currentCheck?.status === 'failed' && (
              <Text
                accessibilityRole="button"
                accessibilityLiveRegion="polite"
                onPress={() => {
                  setNicknameCheck(null);
                  setNicknameRetry((attempt) => attempt + 1);
                }}
                className="mt-2 font-sans text-label-md font-normal text-theme-red-bold"
              >
                {currentCheck.message} 다시 확인
              </Text>
            )}
          </View>
          <TextField
            className="mt-8"
            label="생년월일"
            accessibilityLabel="생년월일"
            placeholder="YYYY. MM. DD"
            readOnly={isSubmitting}
            value={profile.birthDate}
            maxLength={14}
            keyboardType="number-pad"
            onChangeText={(value) => {
              const birthDate = formatBirthDate(value);
              if (birthDate !== profile.birthDate) pendingContinue.current = false;
              setProfile({ ...profile, birthDate });
            }}
            onFocus={() => setFocused('birthDate')}
            onBlur={() => {
              setFocused((field) => (field === 'birthDate' ? null : field));
              setTouched((value) => ({ ...value, birthDate: true }));
            }}
            returnKeyType="done"
            error={showBirthDateError ? (birthDateError ?? true) : undefined}
          />
          <View className="mt-8">
            <View className="flex-row items-center gap-0.5">
              <Text className="font-sans text-label-md font-semibold text-object-boldest">
                성별
              </Text>
              <Text className="font-sans text-label-md font-normal text-object-assistive">
                (선택)
              </Text>
            </View>
            <View className="mt-3 flex-row flex-wrap gap-2" accessibilityRole="radiogroup">
              {GENDER_OPTIONS.map((option) => {
                if (!genderConsent) {
                  return (
                    <View
                      key={option.value ?? 'none'}
                      accessible
                      accessibilityRole="radio"
                      accessibilityLabel={option.label}
                      accessibilityState={{ checked: false, disabled: true }}
                      className="h-9 w-[53px] items-center justify-center rounded-full bg-fill-subtlest"
                    >
                      <Text className="text-center font-sans text-label-md text-object-subtler">
                        {option.label}
                      </Text>
                    </View>
                  );
                }

                const selected = profile.gender === option.value;
                return (
                  <Chip
                    key={option.value ?? 'none'}
                    hierarchy="primary"
                    variant={selected ? 'solid' : 'outlined'}
                    size="md"
                    className={selected ? 'min-w-[53px]' : 'min-w-[53px] !px-[13px]'}
                    disabled={isSubmitting}
                    accessibilityRole="radio"
                    accessibilityLabel={option.label}
                    accessibilityState={{ checked: selected, disabled: isSubmitting }}
                    onPress={() =>
                      setProfile({ ...profile, gender: selected ? undefined : option.value })
                    }
                    hitSlop={{ top: 5, bottom: 5 }}
                  >
                    {option.label}
                  </Chip>
                );
              })}
            </View>
          </View>
        </View>
      </ScrollView>
      <View className="shrink-0 bg-white px-4 pt-2.5" style={{ paddingBottom: insets.bottom + 10 }}>
        <Button
          hierarchy="primary"
          disabled={isSubmitting}
          onPress={handleContinue}
          className="self-stretch"
        >
          {isSubmitting ? '가입 완료 중…' : '계속하기'}
        </Button>
      </View>
    </KeyboardAvoidingView>
  );
}
