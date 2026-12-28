import { weeklyFeed } from '@/lib/weekly-feed';

export function GET(request: Request) {
  return weeklyFeed(request, 'weekly-interests');
}
