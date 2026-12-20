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

import { reportChatRoom, type ReportReasonCode } from '../api/chatApi';
import { runAsync } from '@/shared/utils/runAsync';

// 채팅방 ⋮ → 신고하기 (RP-1). 게시글 신고와 같은 공통 신고 화면을 쓴다.

const REASON_CODE: Record<ReportReason, ReportReasonCode> = {
  sale: 'SALES_INDUCEMENT',
  external: 'EXTERNAL_TRADE',
  inappropriate: 'INAPPROPRIATE_CONTENT',
  fraud: 'FRAUD',
  item: 'ITEM_PROBLEM',
  other: 'OTHER',
};

const isReportReason = (value?: string): value is ReportReason =>
  value !== undefined && value in REASON_CODE;

/** 이미 신고한 방(REPORT_002) 등은 서버 문구로 알린다 */
function reportErrorMessage(error: unknown) {
  if (isAxiosError<ApiResponse<unknown>>(error)) return error.response?.data?.message;
  return error instanceof Error ? error.message : undefined;
}

/** 신고하는 이유 고르기 */
export function ChatReportScreen({ roomId }: { roomId: string }) {
  return (
    <PostReportScreen
      onBack={() => router.back()}
      onReasonPress={(reason) =>
        router.push({ pathname: '/chat/[id]/report-detail', params: { id: roomId, reason } })
      }
    />
  );
}

type ChatReportDetailScreenProps = { roomId: string; reason?: string };

/** 고른 이유 확인 → [신고하기]. 마치면 채팅방으로 돌아가 토스트를 띄운다 */
export function ChatReportDetailScreen({ roomId, reason }: ChatReportDetailScreenProps) {
  const requestInProgress = useRef(false);
  const [submitting, setSubmitting] = useState(false);
  const reportReason = isReportReason(reason) ? reason : 'other';

  const submit = async (detail?: string) => {
    if (requestInProgress.current) return;
    requestInProgress.current = true;
    setSubmitting(true);
    const { sessionId } = useAuthStore.getState();
    await runAsync(
      async () => {
        await reportChatRoom(Number(roomId), REASON_CODE[reportReason], detail ?? null);
        if (useAuthStore.getState().sessionId !== sessionId) return;
        router.dismissTo({
          pathname: '/chat/[id]',
          params: { id: roomId, reportCompleted: String(Date.now()) },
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
