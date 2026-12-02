import { useQuery } from '@tanstack/react-query';
import Constants from 'expo-constants';
import { router } from 'expo-router';
import { openBrowserAsync } from 'expo-web-browser';
import { CaretRightIcon } from 'phosphor-react-native/src/icons/CaretRight';
import { useState } from 'react';
import { ScrollView, Text, View } from 'react-native';

import { Divider, MenuRow, Modal, TopNavigation } from '@/shared/components';

import { getMyInfo } from '../../api/mypageApi';
import { mypageKeys } from '../../api/queryKeys';
import { useToastMessage } from '../../hooks/useToastMessage';
import { copyText } from '../../utils/copyText';
import { ToastOverlay } from '../common/ToastOverlay';

// G-1-3. 설정 - 문의하기 (2729:30765). 항목을 누르면 유형 · 닉네임 · 앱 버전을 채운 문의 폼(웹)으로 간다.
// G-1-3-1. 폼을 열지 못하면 이메일로 보내달라는 모달을 띄운다.

/** 바꾸 문의하기 (Google Forms) */
const INQUIRY_FORM_URL =
  'https://docs.google.com/forms/d/e/1FAIpQLSc_fmZdL1MjVvBXNeXuO6HeJnuCKI0kCDtTPJQqfT-iVoZ_mA/viewform';
/** 폼 질문의 entry ID. 폼에서 질문을 지우고 새로 만들면 바뀐다 */
const FORM_ENTRY = { topic: '2075462385', nickname: '124103064', appVersion: '2107454285' };
const APP_VERSION = Constants.expoConfig?.version ?? '1.0.0';
/** Figma G-1-3-1 주석의 문의 이메일 */
const INQUIRY_EMAIL = 'bakku.help@gmail.com';

// 이번 출시 유형 5개 (Figma 주석 G-08-1). formValue 는 폼의 선택지 문구와 똑같아야 자동으로 골라진다
const TOPICS = [
  { label: '노쇼 신고 이의 제기', formValue: '노쇼 신고 이의 제기' },
  { label: '교환 물품 문제', formValue: '교환 물품 문제 (하자 · 설명과 다름)' },
  { label: '신고 및 제재문의', formValue: '신고 · 제재 문의' },
  { label: '오류 및 버그신고', formValue: '오류 · 버그 신고' },
  { label: '기타 문의', formValue: '기타 문의' },
];

/** 값을 미리 채운 문의 폼 주소 */
function formUrl(topic: string, nickname?: string) {
  const answers = {
    [FORM_ENTRY.topic]: topic,
    [FORM_ENTRY.appVersion]: APP_VERSION,
    ...(nickname ? { [FORM_ENTRY.nickname]: nickname } : null),
  };
  const query = Object.entries(answers)
    .map(([id, value]) => `entry.${id}=${encodeURIComponent(value)}`)
    .join('&');
  return `${INQUIRY_FORM_URL}?usp=pp_url&${query}`;
}

// G-1-3-1 최신 문구
const NOTES = ['선택하면 문의 폼으로 이동해요', '영업일 기준 3일 안에 등록한 이메일로 답변드려요'];

export function InquiryScreen() {
  const [formFailed, setFormFailed] = useState(false);

  const me = useQuery({ queryKey: mypageKeys.me, queryFn: getMyInfo });

  const [toast, setToast] = useToastMessage();
  const closeModal = () => setFormFailed(false);

  // G-1-3-1 [주소 복사]: 문의 이메일을 복사하고 모달을 닫는다
  const copyEmail = async () => {
    const copied = await copyText(INQUIRY_EMAIL);
    closeModal();
    setToast(copied ? '이메일 주소를 복사했어요' : '주소를 복사하지 못했어요');
  };

  const openForm = (topic: string) => {
    openBrowserAsync(formUrl(topic, me.data?.nickname)).catch(() => setFormFailed(true));
  };

  return (
    <View className="flex-1 bg-surface-standard">
      <TopNavigation type="screen" title="문의하기" onBack={() => router.back()} />
      <ScrollView contentContainerClassName="pb-6 pt-4">
        <Text className="h-[26px] px-4 font-sans text-title-2 font-semibold text-object-boldest">
          어떤 도움이 필요하세요?
        </Text>
        <View className="mt-4 gap-2">
          {TOPICS.map(({ label, formValue }) => (
            <MenuRow
              key={formValue}
              label={label}
              trailingIcon={CaretRightIcon}
              onPress={() => openForm(formValue)}
            />
          ))}
        </View>
        {/* 목록 끝(400)과 디바이더(478) 사이 78 */}
        <Divider className="mx-[7.5px] mt-[78px]" />
        {/* 글머리 목록: label/sm · object/subtle, 왼쪽 13 + 들여쓰기 18 */}
        <View className="mt-3.5 pl-[13px]">
          {NOTES.map((note) => (
            <View key={note} className="flex-row">
              <View className="h-[18px] w-[18px] items-center justify-center">
                <View className="size-[3px] rounded-max bg-object-subtle" />
              </View>
              <Text className="shrink font-sans text-label-sm font-normal text-object-subtle">
                {note}
              </Text>
            </View>
          ))}
        </View>
      </ScrollView>

      {/* G-1-3-1: [닫기] 회색 · [주소 복사] 진한 버튼 */}
      <Modal
        visible={formFailed}
        title="문의 폼을 열지 못했어요"
        description={`문의하고 싶은 내용을 이메일로 보내주세요\n${INQUIRY_EMAIL}`}
        primary={{ label: '주소 복사', onPress: () => void copyEmail() }}
        secondary={{ label: '닫기', onPress: closeModal }}
        onRequestClose={closeModal}
      />
      <ToastOverlay message={toast} />
    </View>
  );
}
