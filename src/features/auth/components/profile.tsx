import { Button, Chip, TopNavigation } from '@/shared/components';
import { router, Stack } from 'expo-router';
import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Alert,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Text,
  TextInput,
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

const font = { fontFamily: 'Pretendard', includeFontPadding: false };
const inputClassName = 'mt-3 h-[50px] rounded-lg px-[13px] text-[16px] text-[#232531]';
const helperClassName = 'mt-[6px] text-[14px] leading-5 tracking-[-0.14px]';
const inputStyle = { ...font, lineHeight: 26, paddingVertical: 0, borderWidth: 1 };

function inputColors(focused: boolean, invalid: boolean) {
  if (invalid) return { borderColor: '#EC0042', backgroundColor: '#FFF1EF' };
  if (focused) return { borderColor: '#000419AA', backgroundColor: '#FFFFFF' };
  return { borderColor: '#00144831', backgroundColor: '#FFFFFF' };
}

type ProfileProps = { onBack?: () => void };
type NicknameCheck = { nickname: string } & (
  { status: 'available' } | { status: 'unavailable' | 'failed'; message: string }
);

export default function Profile({ onBack }: ProfileProps) {
  const insets = useSafeAreaInsets();
  const { profile, setProfile } = useSignupStore();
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
    try {
      await completeSignupFromDraft();
      const allowed = await requestNotificationPermission();
      useSignupStore.getState().setNotificationsEnabled(allowed);
      enterMainAfterAuth();
    } catch (error) {
      Alert.alert('가입 완료 실패', error instanceof Error ? error.message : '다시 시도해 주세요.');
    } finally {
      submitting.current = false;
      setIsSubmitting(false);
    }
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
      try {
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
      } catch (error) {
        if (!controller.signal.aborted) {
          pendingContinue.current = false;
          setNicknameCheck({ nickname, status: 'failed', message: nicknameCheckError(error) });
        }
      }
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
            style={font}
            className="text-[28px] leading-[36px] tracking-[-0.56px] text-[#2E303D]"
          >
            어떻게 불러드릴까요?
          </Text>
          <View className="mt-10">
            <Text style={font} className="text-[14px] leading-5 tracking-[-0.14px] text-[#1A1B27]">
              닉네임
            </Text>
            <TextInput
              editable={!isSubmitting}
              accessibilityLabel="닉네임"
              placeholder="사용하실 닉네임을 입력하세요"
              placeholderTextColor="#000A3161"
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
              style={[inputStyle, inputColors(focused === 'nickname', showNicknameError)]}
              className={inputClassName}
            />
            {showNicknameError && (
              <Text
                accessibilityLiveRegion="polite"
                style={font}
                className={`${helperClassName} text-[#EC0042]`}
              >
                {nicknameError}
              </Text>
            )}
            {currentCheck?.status === 'failed' && (
              <Text
                accessibilityRole="button"
                accessibilityLiveRegion="polite"
                onPress={() => {
                  setNicknameCheck(null);
                  setNicknameRetry((attempt) => attempt + 1);
                }}
                style={font}
                className={`${helperClassName} text-[#EC0042]`}
              >
                {currentCheck.message} 다시 확인
              </Text>
            )}
            {!nicknameFormatError && currentCheck?.status === 'available' && (
              <Text
                accessibilityLiveRegion="polite"
                style={font}
                className={`${helperClassName} text-[#00051E8D]`}
              >
                사용할 수 있는 닉네임이에요
              </Text>
            )}
          </View>
          <View className="mt-8">
            <Text style={font} className="text-[14px] leading-5 tracking-[-0.14px] text-[#1A1B27]">
              생년월일
            </Text>
            <TextInput
              editable={!isSubmitting}
              accessibilityLabel="생년월일"
              placeholder="YYYY. MM. DD"
              placeholderTextColor="#000A3161"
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
              style={[inputStyle, inputColors(focused === 'birthDate', showBirthDateError)]}
              className={inputClassName}
            />
            {showBirthDateError && (
              <Text
                accessibilityLiveRegion="polite"
                style={font}
                className={`${helperClassName} text-[#EC0042]`}
              >
                {birthDateError}
              </Text>
            )}
          </View>
          <View className="mt-8">
            <Text style={font} className="text-[14px] leading-5 tracking-[-0.14px] text-[#1A1B27]">
              성별 <Text style={{ color: '#000A3161' }}>(선택)</Text>
            </Text>
            <View className="mt-3 flex-row flex-wrap gap-2" accessibilityRole="radiogroup">
              {GENDER_OPTIONS.map((option) => {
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
                    accessibilityState={{ checked: selected }}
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
