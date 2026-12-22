import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { isAxiosError } from 'axios';
import { router, useNavigation, usePreventRemove } from 'expo-router';
import { useEffect, useState } from 'react';
import { KeyboardAvoidingView, ScrollView, Text, View } from 'react-native';

import {
  checkNicknameAvailability,
  nicknameCheckError,
  nicknameUnavailableMessage,
} from '@/features/auth/api/nicknameAvailability';
import { validateNickname } from '@/features/auth/utils/profileValidation';
import { ActionArea, Modal, TextField, TopNavigation } from '@/shared/components';

import { getMyInfo, type MyInfoResponse, updateNickname } from '../../api/mypageApi';
import { mypageKeys } from '../../api/queryKeys';
import { useToastMessage } from '../../hooks/useToastMessage';
import { ToastOverlay } from '../common/ToastOverlay';
import { runAsync } from '@/shared/utils/runAsync';

// G1-3 닉네임 수정 (3417:48525 · 값 채워짐 3417:48937)
// 수정 중 뒤로 가기 확인 (3417:49058) · 성별 약관 미동의 (3551:61827). 저장은 확인 없이 바로 반영한다.
// 생년월일 · 성별은 가입할 때만 입력할 수 있어서 읽기 전용으로 보여준다.

type Check =
  | { nickname: string; status: 'available' }
  | { nickname: string; status: 'unavailable' | 'failed'; message: string };

/** MB-3 에러 코드 → 문구 */
const SAVE_ERRORS: Record<string, string> = {
  MEMBER_101: '사용할 수 없는 닉네임이에요.',
  MEMBER_102: '이미 사용 중인 닉네임이에요.',
  MEMBER_103: '닉네임은 30일에 한 번 바꿀 수 있어요.',
  MEMBER_104: '지금 닉네임과 같아요.',
};

function saveErrorMessage(error: unknown) {
  if (isAxiosError<{ code?: string; message?: string }>(error)) {
    const code = error.response?.data?.code;
    if (code && SAVE_ERRORS[code]) return SAVE_ERRORS[code];
  }
  return '저장하지 못했어요. 잠시 후 다시 시도해 주세요.';
}

/** 2000-01-01 → 2000.01.01 */
function formatBirthDate(value?: string) {
  const [year, month, day] = (value ?? '').split('-');
  return year && month && day ? `${year}.${month}.${day}` : '';
}

const GENDER: Record<NonNullable<MyInfoResponse['gender']>, string> = {
  MALE: '남성',
  FEMALE: '여성',
};

/** 다음 변경 가능 시각이 아직 안 왔으면 'M월 D일' */
function lockedUntil(changeableAt: string | null | undefined) {
  if (!changeableAt) return null;
  const date = new Date(changeableAt);
  if (Number.isNaN(date.getTime()) || date.getTime() <= Date.now()) return null;
  return `${date.getMonth() + 1}월 ${date.getDate()}일`;
}

/**
 * 읽기 전용 입력칸: 이름 · 값은 object/subtler, 테두리는 입력칸과 같다.
 * 안내는 object/alternative (helperMuted 면 object/subtle)
 */
function ReadOnlyField({
  label,
  value,
  helper,
  helperMuted = false,
}: {
  label: string;
  value: string;
  helper: string;
  helperMuted?: boolean;
}) {
  return (
    <View accessible className="gap-3">
      <Text className="font-sans text-label-md font-semibold text-object-subtler">{label}</Text>
      <View className="gap-2">
        <View className="rounded-8 border border-stroke-alpha-assistive px-3.5 py-3">
          <Text className="font-sans text-body-lg font-normal text-object-subtler">
            {value || ' '}
          </Text>
        </View>
        <Text
          className={`font-sans text-label-md font-normal ${helperMuted ? 'text-object-subtle' : 'text-object-alternative'}`}
        >
          {helper}
        </Text>
      </View>
    </View>
  );
}

const SIGNUP_ONLY = '가입 시에만 수정 가능해요';

export function NicknameEditScreen() {
  const queryClient = useQueryClient();
  const navigation = useNavigation();
  const [toast, setToast] = useToastMessage();
  const me = useQuery({ queryKey: mypageKeys.me, queryFn: getMyInfo });
  const current = me.data?.nickname ?? '';

  const [draft, setDraft] = useState<string | null>(null);
  const nickname = draft ?? current;
  const [check, setCheck] = useState<Check | null>(null);
  const [focused, setFocused] = useState(false);
  type LeaveAction = Parameters<typeof navigation.dispatch>[0];
  const [leaveAction, setLeaveAction] = useState<LeaveAction | null>(null);
  /** [저장 안 함]을 누른 뒤 이어서 할 이동. 막기를 먼저 끈 다음에 보낸다 */
  const [discardAction, setDiscardAction] = useState<LeaveAction | null>(null);

  const locked = lockedUntil(me.data?.nicknameChangeableAt);
  const changed = draft !== null && nickname.trim() !== current;
  const formatError = changed ? validateNickname(nickname) : null;
  const currentCheck = check?.nickname === nickname ? check : null;

  const save = useMutation({
    mutationFn: () => updateNickname(nickname),
    onSuccess: async (result) => {
      queryClient.setQueryData<MyInfoResponse>(mypageKeys.me, (old) =>
        old && result ? { ...old, ...result } : old,
      );
      await queryClient.invalidateQueries({ queryKey: mypageKeys.me });
      setDraft(null);
    },
    onError: (error) => setToast(saveErrorMessage(error)),
  });

  // 저장이 끝나 draft 가 비워지면 (막을 것이 없으니) 돌아간다
  useEffect(() => {
    if (save.isSuccess && draft === null) router.back();
  }, [save.isSuccess, draft]);

  // 입력이 멈추고 0.5초 뒤 중복 확인 (가입 프로필 화면과 같은 방식)
  useEffect(() => {
    if (!changed || formatError || locked) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      await runAsync(
        async () => {
          const result = await checkNicknameAvailability(nickname, controller.signal);
          if (controller.signal.aborted) return;
          setCheck(
            result.available
              ? { nickname, status: 'available' }
              : {
                  nickname,
                  status: 'unavailable',
                  message: nicknameUnavailableMessage(result.reason),
                },
          );
        },
        {
          onError: (error: unknown) => {
            if (!controller.signal.aborted) {
              setCheck({ nickname, status: 'failed', message: nicknameCheckError(error) });
            }
          },
        },
      );
    }, 500);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [nickname, changed, formatError, locked]);

  // G1-3-2 뒤로 가기 확인: 바꾼 닉네임이 있는데 저장하지 않고 나가려 할 때
  usePreventRemove(changed && !discardAction && !save.isPending && !save.isSuccess, ({ data }) => {
    setLeaveAction(data.action);
  });

  // 같은 렌더에서 바로 보내면 아직 막혀 있어서 확인 창이 다시 뜬다. 막기가 꺼진 다음 렌더에서 보낸다
  useEffect(() => {
    if (discardAction) navigation.dispatch(discardAction);
  }, [discardAction, navigation]);

  const helper = locked
    ? `닉네임은 30일에 한 번 바꿀 수 있어요 (${locked}부터 가능)`
    : '닉네임은 30일에 한 번 변경 가능해요';
  const checkError =
    currentCheck && currentCheck.status !== 'available' ? currentCheck.message : null;
  // 형식 오류는 입력을 마친 뒤에 보여준다
  const error = locked ? null : formatError ? !focused && formatError : checkError;

  const canSave =
    !locked && changed && !formatError && currentCheck?.status === 'available' && !save.isPending;

  const gender = me.data?.gender;
  const genderMissing = !!me.data && !gender;

  // G1-3-2 [저장]: 저장할 수 없는 닉네임이면 나가지 않고 이유를 알려준다
  const saveAndLeave = () => {
    setLeaveAction(null);
    if (canSave) save.mutate();
    else
      setToast(formatError ?? checkError ?? '닉네임을 확인하고 있어요. 잠시 후 다시 저장해 주세요');
  };

  return (
    // Android 도 키보드만큼 줄인다 (edge-to-edge 에서는 화면이 저절로 줄지 않아 저장 버튼이 가려진다)
    <KeyboardAvoidingView behavior="padding" className="flex-1 bg-surface-standard">
      <TopNavigation type="screen" title="닉네임 수정" onBack={() => router.back()} />
      {/* 입력칸 사이 28 */}
      <ScrollView
        contentContainerClassName="gap-7 px-4 pb-6 pt-6"
        keyboardShouldPersistTaps="handled"
      >
        <TextField
          label="닉네임"
          placeholder="닉네임을 입력해주세요"
          accessibilityLabel="닉네임"
          helperText={helper}
          error={error || undefined}
          readOnly={!!locked}
          value={nickname}
          onChangeText={(text) => setDraft(text)}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          maxLength={10}
          autoCorrect={false}
          autoCapitalize="none"
        />
        <ReadOnlyField
          label="생년월일"
          value={formatBirthDate(me.data?.birthDate)}
          helper={SIGNUP_ONLY}
        />
        {/* 성별을 받지 않은 회원은 '-' (G1-3-3) */}
        <ReadOnlyField
          label="성별"
          value={genderMissing ? '-' : gender ? GENDER[gender] : ''}
          helper={genderMissing ? '약관에 따라 성별 수집이 불가능해요' : SIGNUP_ONLY}
          helperMuted={genderMissing}
        />
      </ScrollView>

      <View>
        {/* 토스트는 저장 버튼 바로 위 */}
        <View className="absolute inset-x-0 top-0">
          <ToastOverlay message={toast} />
        </View>
        <ActionArea
          main={{
            label: '저장',
            hierarchy: 'primary',
            disabled: !canSave,
            onPress: () => save.mutate(),
          }}
        />
      </View>

      <Modal
        visible={leaveAction !== null}
        title="변경사항을 저장할까요?"
        description="저장하지 않으면 닉네임이 변경되지 않아요"
        primary={{ label: '저장', onPress: saveAndLeave }}
        secondary={{
          label: '저장 안 함',
          onPress: () => {
            setDiscardAction(leaveAction);
            setLeaveAction(null);
          },
        }}
        onRequestClose={() => setLeaveAction(null)}
      />
    </KeyboardAvoidingView>
  );
}
