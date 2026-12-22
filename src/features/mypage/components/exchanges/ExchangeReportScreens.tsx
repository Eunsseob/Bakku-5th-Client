import { isAxiosError } from 'axios';
import { router, Stack } from 'expo-router';
import { useRef, useState } from 'react';
import { Alert } from 'react-native';

import {
  PostReportDetailScreen,
  type ReportReason,
} from '@/features/home/components/PostReportDetailScreen';
import { PostReportScreen } from '@/features/home/components/PostReportScreen';
import type { ApiResponse } from '@/shared/api/client';
import { useAuthStore } from '@/shared/api/useAuthStore';

import { type MemberReportReason, reportMember } from '../../api/mypageApi';
import { runAsync } from '@/shared/utils/runAsync';

// G2-1 교환 내역 ⋮ → 신고하기 (RP-1 회원 신고). 공통 신고 화면에 '제품 문제'(ITEM_PROBLEM)를 더한다.
// ITEM_PROBLEM 은 교환을 완료한 상대에게만 보여준다 (교환 내역의 ⋮ 는 교환 완료 건에만 있다).

const REASONS: ReportReason[] = ['sale', 'external', 'inappropriate', 'fraud', 'item', 'other'];

const REASON_CODE: Record<ReportReason, MemberReportReason> = {
  sale: 'SALES_INDUCEMENT',
  external: 'EXTERNAL_TRADE',
  inappropriate: 'INAPPROPRIATE_CONTENT',
  fraud: 'FRAUD',
  item: 'ITEM_PROBLEM',
  other: 'OTHER',
};

const isReportReason = (value?: string): value is ReportReason =>
  value !== undefined && value in REASON_CODE;

/** 이미 신고한 회원(REPORT_002) · 나 자신(REPORT_004) 등은 서버 문구로 알린다 */
function reportErrorMessage(error: unknown) {
  if (isAxiosError<ApiResponse<unknown>>(error)) return error.response?.data?.message;
  return error instanceof Error ? error.message : undefined;
}

/** 신고하는 이유 고르기 */
type MemberReportTarget = { memberId: string; source?: string; postId?: string };

export function ExchangeReportScreen({ memberId, source, postId }: MemberReportTarget) {
  return (
    <PostReportScreen
      reasons={source === 'profile' ? REASONS.filter((reason) => reason !== 'item') : REASONS}
      onBack={() => router.back()}
      onReasonPress={(reason) =>
        router.push({
          pathname: '/me/exchange-report-detail',
          params: { memberId, reason, source, postId },
        })
      }
    />
  );
}

/** 고른 이유 확인 → [신고하기]. 마치면 교환 내역으로 돌아가 토스트를 띄운다 */
export function ExchangeReportDetailScreen({
  memberId,
  reason,
  source,
  postId,
}: MemberReportTarget & { reason?: string }) {
  const requestInProgress = useRef(false);
  const [submitting, setSubmitting] = useState(false);
  const reportReason =
    isReportReason(reason) && !(source === 'profile' && reason === 'item') ? reason : 'other';

  const submit = async (detail?: string) => {
    const targetId = Number(memberId);
    if (requestInProgress.current || !Number.isSafeInteger(targetId) || targetId <= 0) return;
    requestInProgress.current = true;
    setSubmitting(true);
    const { sessionId } = useAuthStore.getState();
    await runAsync(
      async () => {
        await reportMember(targetId, REASON_CODE[reportReason], detail ?? null);
        if (useAuthStore.getState().sessionId !== sessionId) return;
        if (source === 'profile') {
          router.dismissTo({ pathname: '/post/author', params: { userId: memberId, postId } });
          Alert.alert('신고가 접수됐어요');
          return;
        }
        router.dismissTo({
          pathname: '/me/exchanges',
          params: { reportCompleted: String(Date.now()) },
        });
      },
      {
        onError: (error: unknown) => {
          if (useAuthStore.getState().sessionId !== sessionId) return;
          Alert.alert(
            '신고 실패',
            reportErrorMessage(error) || '신고를 접수하지 못했어요. 다시 시도해 주세요.',
          );
        },
        onFinally: () => {
          requestInProgress.current = false;
          setSubmitting(false);
        },
      },
    );
  };

  return (
    <>
      <Stack.Screen options={{ gestureEnabled: !submitting }} />
      <PostReportDetailScreen
        key={reportReason}
        reason={reportReason}
        onBack={() => {
          if (!requestInProgress.current) router.back();
        }}
        onSubmit={(detail) => void submit(detail)}
        submitting={submitting}
      />
    </>
  );
}
