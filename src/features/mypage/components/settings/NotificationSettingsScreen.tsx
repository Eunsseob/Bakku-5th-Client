import { semantic } from '@/design-tokens';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { router } from 'expo-router';
import { CaretRightIcon } from 'phosphor-react-native/src/icons/CaretRight';
import { useState } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';

import { Icon, Modal, TopNavigation } from '@/shared/components';

import {
  getMyInfo,
  getNotificationSettings,
  type MyInfoResponse,
  type NotificationType,
  updateMarketingConsent,
  updateNotificationSetting,
} from '../../api/mypageApi';
import { mypageKeys } from '../../api/queryKeys';
import { useNotificationPermission } from '../../hooks/useNotificationPermission';
import { useToastMessage } from '../../hooks/useToastMessage';
import { Toggle } from '../common/Toggle';
import { ToastOverlay } from '../common/ToastOverlay';

// G3-1 알림 설정 (3461:84542) · 약속 알림 끄기 확인 (3466:85034) · 휴대폰 알림 꺼짐 (3466:85267)
// 교환 요청 · 채팅 · 약속(교환 확인 포함)은 NT-5/NT-6, 마케팅 정보 수신은 MB-7 로 바로 저장한다.
// 첫 줄은 Figma 화면에 '알림 설정' 이지만 주석(G-06-1)의 토글 이름 '교환 요청' 을 쓴다.

type Row = { type: NotificationType; label: string };

const ROWS: Row[] = [
  { type: 'EXCHANGE_REQUEST', label: '교환 요청' },
  { type: 'CHAT', label: '채팅 메시지' },
  { type: 'APPOINTMENT', label: '약속 및 교환 완료 확인' },
  { type: 'MARKETING', label: '마케팅 정보 수신' },
];

const SAVE_FAILED = '저장하지 못했어요. 잠시 후 다시 시도해 주세요';

/** 한 줄: label/lg + 토글, 높이 48 */
function ToggleRow({
  label,
  value,
  disabled,
  onChange,
}: {
  label: string;
  value: boolean;
  disabled: boolean;
  onChange: (value: boolean) => void;
}) {
  return (
    <View className="min-h-12 flex-row items-center justify-between gap-6 px-4 py-2.5">
      <Text className="shrink font-sans text-label-lg font-normal text-object-bolder">{label}</Text>
      <Toggle accessibilityLabel={label} value={value} disabled={disabled} onChange={onChange} />
    </View>
  );
}

/** 휴대폰 알림이 꺼져 있을 때 맨 위 띠: 높이 44 · surface/deeper · 안쪽 14×12 */
function PhoneNotificationOff({ onPress }: { onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={onPress}
      className="flex-row items-center gap-1 bg-surface-deeper px-3.5 py-3"
    >
      <Text className="flex-1 font-sans text-label-md font-normal text-object-boldest">
        휴대폰 설정에서 알림이 꺼져있어요
      </Text>
      <Text className="font-sans text-label-md font-normal text-object-alternative">알림 켜기</Text>
      <Icon icon={CaretRightIcon} size="lg" color={semantic.object.alternative} />
    </Pressable>
  );
}

export function NotificationSettingsScreen() {
  const queryClient = useQueryClient();
  const [toast, setToast] = useToastMessage();
  const [confirmAppointmentOff, setConfirmAppointmentOff] = useState(false);
  const phone = useNotificationPermission();

  const me = useQuery({ queryKey: mypageKeys.me, queryFn: getMyInfo });
  const settings = useQuery({
    queryKey: mypageKeys.notificationSettings,
    queryFn: getNotificationSettings,
  });

  const save = useMutation({
    mutationFn: async ({ type, enabled }: { type: NotificationType; enabled: boolean }) => {
      if (type === 'MARKETING') await updateMarketingConsent(enabled);
      else await updateNotificationSetting(type, enabled);
    },
    // 누르면 바로 바뀐 것처럼 보여주고, 실패하면 되돌린다
    onMutate: ({ type, enabled }) => {
      if (type === 'MARKETING') {
        queryClient.setQueryData<MyInfoResponse>(mypageKeys.me, (old) =>
          old ? { ...old, marketingAgreed: enabled } : old,
        );
      } else {
        queryClient.setQueryData<Awaited<ReturnType<typeof getNotificationSettings>>>(
          mypageKeys.notificationSettings,
          (old) =>
            old && {
              settings: old.settings.map((item) =>
                item.type === type ? { ...item, enabled } : item,
              ),
            },
        );
      }
    },
    onError: () => setToast(SAVE_FAILED),
    onSettled: (_data, _error, { type }) =>
      queryClient.invalidateQueries({
        queryKey: type === 'MARKETING' ? mypageKeys.me : mypageKeys.notificationSettings,
      }),
  });

  const valueOf = (type: NotificationType) => {
    if (type === 'MARKETING') return me.data?.marketingAgreed ?? false;
    return settings.data?.settings.find((item) => item.type === type)?.enabled ?? true;
  };
  const loaded = (type: NotificationType) => (type === 'MARKETING' ? !!me.data : !!settings.data);

  const change = (type: NotificationType, enabled: boolean) => {
    // 약속 · 교환 확인을 끌 때는 한 번 더 묻는다
    if (type === 'APPOINTMENT' && !enabled) {
      setConfirmAppointmentOff(true);
      return;
    }
    save.mutate({ type, enabled });
  };

  return (
    <View className="flex-1 bg-surface-standard">
      <TopNavigation type="screen" title="알림 설정" onBack={() => router.back()} />
      {phone.isOff ? (
        <PhoneNotificationOff
          onPress={() => void phone.turnOn().catch(() => setToast('설정을 열지 못했어요'))}
        />
      ) : null}
      <ScrollView contentContainerClassName={`pb-6 ${phone.isOff ? '' : 'pt-6'}`}>
        {ROWS.map((row) => {
          // 휴대폰 알림이 꺼져 있으면 마케팅 정보 수신 말고는 꺼진 모양이고 누를 수 없다 (저장된 값은 그대로)
          const blocked = phone.isOff && row.type !== 'MARKETING';
          return (
            <ToggleRow
              key={row.type}
              label={row.label}
              value={!blocked && valueOf(row.type)}
              disabled={blocked || !loaded(row.type)}
              onChange={(enabled) => change(row.type, enabled)}
            />
          );
        })}
      </ScrollView>

      <Modal
        visible={confirmAppointmentOff}
        title="약속 알림을 끌까요?"
        description={'이 알림을 끄면 약속 시간 변경 같은\n중요 알림이 오지 않아요.'}
        primary={{
          label: '알림 끄기',
          onPress: () => {
            setConfirmAppointmentOff(false);
            save.mutate({ type: 'APPOINTMENT', enabled: false });
          },
        }}
        secondary={{ label: '취소', onPress: () => setConfirmAppointmentOff(false) }}
        onRequestClose={() => setConfirmAppointmentOff(false)}
      />
      <ToastOverlay message={toast} />
    </View>
  );
}
