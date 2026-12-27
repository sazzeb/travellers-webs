import { useState } from 'react';
import { Icon } from '@/components/ui/icon';
import { type PublishedRoom } from './types';

export function PropertyImage({
  src,
  name,
  room = false,
}: {
  src?: string;
  name: string;
  room?: boolean;
}) {
  const [failed, setFailed] = useState(false);
  return src && !failed ? (
    <img
      src={src}
      loading="lazy"
      referrerPolicy="no-referrer"
      alt={name}
      onError={() => setFailed(true)}
    />
  ) : room ? (
    <span className="room-placeholder">
      <Icon name="bed" />
      Photo unavailable
    </span>
  ) : null;
}

export function RoomImage({ room }: { room: PublishedRoom }) {
  const category = !room.image && room.category_image && room.category_name;
  return (
    <>
      <PropertyImage
        key={room.image || room.category_image}
        src={room.image || room.category_image}
        name={category || room.name}
        room
      />
      {category && <span className="category-caption">{category} · shared gallery</span>}
    </>
  );
}
