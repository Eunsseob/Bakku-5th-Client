import { Platform } from 'react-native';

export async function requestNotificationPermission(): Promise<boolean> {
  if (Platform.OS !== 'ios' && Platform.OS !== 'android') return false;

  try {
    const notifications = await import('expo-notifications');
    if (Platform.OS === 'android') {
      await notifications.setNotificationChannelAsync('default', {
        name: '일반 알림',
        importance: notifications.AndroidImportance.DEFAULT,
      });
    }

    const permission = await notifications.getPermissionsAsync();
    if (permission.granted || !permission.canAskAgain) return permission.granted;
    return (await notifications.requestPermissionsAsync()).granted;
  } catch (error) {
    if (__DEV__) console.warn('알림 권한을 요청하지 못했어요.', error);
    return false;
  }
}
