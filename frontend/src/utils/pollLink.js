import { Share } from 'react-native';
import { getBaseURL } from '../api/client';

// A poll link anyone can tap in WhatsApp etc.: it opens a small page on the
// API server that jumps into the app (foldd://poll/CODE) or shows the code.
export async function pollUrl(code) {
  return `${await getBaseURL()}/p/${code}`;
}

export async function sharePoll(poll) {
  const url = await pollUrl(poll.code);
  return Share.share({
    message: `${poll.question || 'Help me pick an outfit!'} Vote here 👉 ${url}\n(or open FoldD → Outfits → Polls → Enter code ${poll.code})`,
    url,
  });
}
