import { router } from 'expo-router';

import { BottomNavigation, type BottomNavigationItem } from './BottomNavigation';
import {
  HomeFilledIcon,
  HomeOutlinedIcon,
  MessageFilledIcon,
  MessageOutlinedIcon,
  UserFilledIcon,
  UserOutlinedIcon,
} from './TabIcons';

// 메인 탭 바: BDS Bottom Navigation 에 앱의 탭을 넣은 것
// 아이콘은 Figma UI-Flow '(현)UI 전개 시안' 기준: 선택된 탭은 채운 모양, 나머지는 테두리 모양
const TABS = [
  { key: 'home', label: '홈', icon: HomeOutlinedIcon, selectedIcon: HomeFilledIcon },
  { key: 'chat', label: '채팅', icon: MessageOutlinedIcon, selectedIcon: MessageFilledIcon },
  { key: 'mypage', label: '마이', icon: UserOutlinedIcon, selectedIcon: UserFilledIcon },
] as const satisfies readonly BottomNavigationItem[];

export type MainTab = (typeof TABS)[number]['key'];

type MainTabBarProps = {
  active: MainTab;
  /** 탭 이동. 없으면 같은 그룹의 탭 화면으로 바꿔 끼운다 */
  onSelect?: (tab: MainTab) => void;
  /** 지금 탭을 다시 눌렀을 때 (그 탭을 처음 상태로 되돌린다) */
  onReselect?: (tab: MainTab) => void;
  /** 하단 홈 인디케이터 여백 */
  safeArea?: boolean;
  /** 채팅 탭에 보여줄 안 읽은 메시지 수. 0 이면 배지가 없다 */
  chatUnreadCount?: number;
};

export default function MainTabBar({
  active,
  onSelect,
  onReselect,
  safeArea = true,
  chatUnreadCount = 0,
}: MainTabBarProps) {
  return (
    <BottomNavigation
      items={TABS.map<BottomNavigationItem<MainTab>>((tab) =>
        tab.key === 'chat' ? { ...tab, badge: chatUnreadCount } : tab,
      )}
      selectedKey={active}
      safeArea={safeArea}
      onSelect={(tab) => {
        if (tab === active) {
          onReselect?.(tab);
          return;
        }
        if (onSelect) onSelect(tab);
        else router.replace(`/(main)/${tab}`);
      }}
    />
  );
}
