import { reactive } from 'vue';

export interface OfflineYoutubeNoticeState {
  visible: boolean;
  title: string;
  label: string;
  url: string;
}

export const offlineYoutubeNotice = reactive<OfflineYoutubeNoticeState>({
  visible: false,
  title: '',
  label: '',
  url: '',
});

export function showOfflineYoutubeNotice(input: {
  title?: string;
  label?: string;
  url?: string;
}) {
  offlineYoutubeNotice.title = input.title?.trim() || input.label?.trim() || 'YouTube video';
  offlineYoutubeNotice.label = input.label?.trim() ?? '';
  offlineYoutubeNotice.url = input.url?.trim() ?? '';
  offlineYoutubeNotice.visible = true;
}

export function closeOfflineYoutubeNotice() {
  offlineYoutubeNotice.visible = false;
}
