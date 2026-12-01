import { semantic } from '@/design-tokens';
import { CaretDownIcon } from 'phosphor-react-native/src/icons/CaretDown';
import { CaretLeftIcon } from 'phosphor-react-native/src/icons/CaretLeft';
import { XIcon } from 'phosphor-react-native/src/icons/X';
import type { ReactNode } from 'react';
import { Pressable, ScrollView, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Chip } from '../action/Chip';
import { Icon, type IconComponent } from '../display/Icon';
import { IconButton } from '../action/IconButton';
import { LabelButton } from '../action/LabelButton';
import { IconBadgeAnchor, NotificationBadge } from './NotificationBadge';
import { SearchField, type SearchFieldProps } from '../input/SearchField';

// BDS Top Navigation: 화면 상단에 고정되는 바 (상태바 영역 + 56px 바 + 선택적 칩 탭)
// type: home(큰 제목) / screen(가운데 제목 + 뒤로) / searchField(뒤로 + 검색 필드)

export type TopNavigationAction = {
  icon: IconComponent;
  accessibilityLabel: string;
  onPress: () => void;
  /** 점 알림 배지 표시 */
  badge?: boolean;
};

export type TopNavigationTab = {
  key: string;
  label: string;
  /** 칩 오른쪽 아래 화살표 (필터처럼 눌러서 고르는 탭) */
  trailingIconVisible?: boolean;
};

type TabsProps = {
  items: TopNavigationTab[];
  /** 함께 적용되는 필터면 여러 개 */
  selectedKey: string | readonly string[];
  onSelect: (key: string) => void;
};

type CommonProps = {
  /** 바 아래 가로 스크롤 칩 탭 */
  tabs?: TabsProps;
  /** 상단 상태바 높이만큼 여백을 둔다. 화면이 이미 safe area 를 처리하면 false */
  safeArea?: boolean;
  className?: string;
};

type HomeProps = CommonProps & {
  type: 'home';
  title: string;
  /** 제목 옆 아래 화살표 + 제목을 눌렀을 때 동작 */
  onTitlePress?: () => void;
  actions?: TopNavigationAction[];
};

type ScreenProps = CommonProps & {
  type: 'screen';
  title?: string;
  description?: string;
  onBack?: () => void;
  /** 왼쪽 버튼 모양. 아래에서 올라오는 화면은 'close'(X) */
  backType?: 'back' | 'close';
  backIconColor?: string;
  /** 오른쪽 텍스트 버튼 */
  trailingLabel?: string;
  onTrailingPress?: () => void;
  /** 오른쪽 아이콘 버튼 (trailingLabel 이 없을 때) */
  actions?: TopNavigationAction[];
  /** 제목 크기. sm 은 1차 와이어프레임 채팅방 헤더(제목 14 SemiBold · 설명 11 Regular) */
  titleSize?: 'md' | 'sm';
};

type SearchProps = CommonProps & {
  /** 왼쪽 뒤로 가기 + 검색 필드 (예: 장소 검색) */
  type: 'searchField';
  onBack?: () => void;
  backType?: 'back' | 'close';
  onClose?: () => void;
  /** 검색 필드에 그대로 넘긴다. 돋보기 아이콘은 기본으로 숨긴다 */
  search: SearchFieldProps;
};

type TopNavigationProps = HomeProps | ScreenProps | SearchProps;

function ActionButton({ icon, accessibilityLabel, onPress, badge }: TopNavigationAction) {
  return (
    <View className="p-2.5">
      <View className="size-6">
        <IconButton icon={icon} accessibilityLabel={accessibilityLabel} onPress={onPress} />
        {badge ? (
          <IconBadgeAnchor>
            <NotificationBadge size="md" />
          </IconBadgeAnchor>
        ) : null}
      </View>
    </View>
  );
}

function Tabs({ items, selectedKey, onSelect }: TabsProps) {
  return (
    <ScrollView
      horizontal
      showsHorizontalScrollIndicator={false}
      accessibilityRole="tablist"
      contentContainerClassName="gap-2 px-4 py-1"
    >
      {items.map((tab) => {
        const selected =
          typeof selectedKey === 'string' ? tab.key === selectedKey : selectedKey.includes(tab.key);
        return (
          <Chip
            key={tab.key}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            hierarchy={selected ? 'primary' : 'secondary'}
            size="lg"
            trailingIconVisible={tab.trailingIconVisible}
            // 1차 와이어프레임 칩 색: 선택 gray-700 · 미선택 gray-50
            className={selected ? '!bg-gray-700' : '!bg-gray-50'}
            onPress={() => onSelect(tab.key)}
          >
            {tab.label}
          </Chip>
        );
      })}
    </ScrollView>
  );
}

function HomeBar({ title, onTitlePress, actions = [] }: HomeProps) {
  return (
    <View className="h-14 flex-row items-center justify-between p-1.5">
      <Pressable
        accessibilityRole={onTitlePress ? 'button' : 'header'}
        disabled={!onTitlePress}
        onPress={onTitlePress}
        className="h-11 flex-1 flex-row items-center gap-1.5 py-2.5 pl-2.5"
      >
        <Text numberOfLines={1} className="font-sans text-title-2 font-semibold text-object-bolder">
          {title}
        </Text>
        {onTitlePress ? (
          <Icon icon={CaretDownIcon} size="md" color={semantic.object.subtle} />
        ) : null}
      </Pressable>
      <View className="flex-row items-center">
        {actions.map((action) => (
          <ActionButton key={action.accessibilityLabel} {...action} />
        ))}
      </View>
    </View>
  );
}

function BackButton({
  onBack,
  backType = 'back',
  color,
}: {
  onBack: () => void;
  backType?: 'back' | 'close';
  color?: string;
}) {
  return (
    <View className="p-2.5">
      {backType === 'close' ? (
        <IconButton icon={XIcon} color={color} accessibilityLabel="닫기" onPress={onBack} />
      ) : (
        <IconButton
          icon={CaretLeftIcon}
          color={color}
          accessibilityLabel="뒤로 가기"
          onPress={onBack}
        />
      )}
    </View>
  );
}

function SearchBar({ onBack, backType, onClose, search }: SearchProps) {
  return (
    <View
      className={`h-14 flex-row items-center py-1.5 ${onClose ? 'pr-1.5' : 'pr-4'} ${onBack ? 'pl-1.5' : 'pl-4'}`}
    >
      {onBack ? <BackButton onBack={onBack} backType={backType} /> : null}
      <SearchField
        leadingIconVisible={false}
        {...search}
        className={`flex-1 ${search.className ?? ''}`}
      />
      {onClose ? (
        <Pressable
          accessibilityRole="button"
          onPress={onClose}
          className="h-11 w-[45px] items-center justify-center"
        >
          <Text className="font-sans text-[14px] leading-5 tracking-[-0.14px] text-[#000A3161]">
            닫기
          </Text>
        </Pressable>
      ) : null}
    </View>
  );
}

function ScreenBar({
  title,
  description,
  onBack,
  backType = 'back',
  backIconColor,
  trailingLabel,
  onTrailingPress,
  actions = [],
  titleSize = 'md',
}: ScreenProps) {
  const small = titleSize === 'sm';
  return (
    <View className="h-14 flex-row items-center justify-between p-1.5">
      {title ? (
        <View
          className="absolute inset-x-[50px] inset-y-0 items-center justify-center"
          style={{ pointerEvents: 'none' }}
        >
          <Text
            numberOfLines={1}
            accessibilityRole="header"
            className={`font-sans font-semibold ${small ? 'text-label-md text-object-boldest' : 'text-label-lg text-object-bolder'}`}
          >
            {title}
          </Text>
          {description ? (
            <Text
              numberOfLines={1}
              className={`font-sans font-normal text-object-alternative ${small ? 'text-label-xs' : 'text-body-2xs'}`}
            >
              {description}
            </Text>
          ) : null}
        </View>
      ) : null}
      {onBack ? <BackButton onBack={onBack} backType={backType} color={backIconColor} /> : <View />}
      {trailingLabel ? (
        <View className="px-2.5 py-3">
          <LabelButton hierarchy="tertiary" size="md" onPress={onTrailingPress}>
            {trailingLabel}
          </LabelButton>
        </View>
      ) : (
        <View className="flex-row items-center">
          {actions.map((action) => (
            <ActionButton key={action.accessibilityLabel} {...action} />
          ))}
        </View>
      )}
    </View>
  );
}

export function TopNavigation(props: TopNavigationProps) {
  const insets = useSafeAreaInsets();
  const { tabs, safeArea = true, className } = props;

  let bar: ReactNode;
  if (props.type === 'home') {
    bar = <HomeBar {...props} />;
  } else if (props.type === 'searchField') {
    bar = <SearchBar {...props} />;
  } else {
    bar = <ScreenBar {...props} />;
  }

  return (
    <View
      className={`bg-surface-standard ${className ?? ''}`}
      style={safeArea ? { paddingTop: insets.top } : undefined}
    >
      {bar}
      {tabs ? <Tabs {...tabs} /> : null}
    </View>
  );
}
