import type { Visit } from './types';
import { StopDisclosure } from './stop-detail-controls';
import { type StopScheduleProps, StopSchedule } from './stop-schedule';
import { VenueDetails } from './venue-details';

type StopDetailsProps = {
  stop: Visit;
  area: string;
  guests?: number;
  schedule?: Omit<StopScheduleProps, 'stop' | 'area'>;
};

export function StopDetails({ stop, area, guests, schedule }: StopDetailsProps) {
  return (
    <div className="twFold">
      <StopDisclosure venue>
        <VenueDetails stop={stop} area={area} guests={guests} />
      </StopDisclosure>
      {schedule && (
        <StopDisclosure>
          <StopSchedule stop={stop} area={area} {...schedule} />
        </StopDisclosure>
      )}
    </div>
  );
}
