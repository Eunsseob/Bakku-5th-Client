import { useChatUnreadCount } from '@/features/appointment/chat';
import MainTabBar, { type MainTab } from '@/shared/components/navigation/MainTabBar';
import { Tabs } from 'expo-router';
import { View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

export const unstable_settings = { initialRouteName: 'home' };

export default function MainLayout() {
  const insets = useSafeAreaInsets();
  const chatUnreadCount = useChatUnreadCount();
  return (
    <Tabs
      backBehavior="history"
      screenOptions={{ headerShown: false, animation: 'none' }}
      tabBar={({ state, emitter, navigateToTab }) =>
        state.routes[state.index].name === '(post-create)' ? null : (
          // 아래 여백(홈 인디케이터)은 BottomNavigation 이 넣는다
          <View
            className="bg-surface-standard"
            style={{ paddingLeft: insets.left, paddingRight: insets.right }}
          >
            <MainTabBar
              active={state.routes[state.index].name as MainTab}
              chatUnreadCount={chatUnreadCount}
              onSelect={(tab) => {
                const route = state.routes.find((candidate) => candidate.name === tab);
                if (route) navigateToTab(route.key);
              }}
              // 지금 탭을 다시 누르면 tabPress 를 보내서 그 탭을 처음 상태로 (스택은 첫 화면 · 목록은 맨 위 · 새로 읽기)
              onReselect={() => {
                emitter.emit({
                  type: 'tabPress',
                  target: state.routes[state.index].key,
                  canPreventDefault: true,
                });
              }}
            />
          </View>
        )
      }
    >
      <Tabs.Screen name="home" />
      <Tabs.Screen name="exchange-map" />
      <Tabs.Screen name="chat" />
      <Tabs.Screen name="mypage" />
      {/*// 작성 화면은 이동 가능하게 등록하고, 탭바만 숨김*/}
      <Tabs.Screen name="(post-create)" />
    </Tabs>
  );
}
