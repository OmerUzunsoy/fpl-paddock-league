"""Extract verified passes from decoded F1 25 frames for one race.

Use extract(lap_frames, participant_frames, event_codes, driver_ids, start_frame).
Frames map frame numbers to raw packets. event_codes contains (frame, packet[29:42]).
driver_ids follows packet car order. Exclude formation laps with start_frame.
"""
from bisect import bisect_left, bisect_right
from struct import unpack_from


def extract(laps, participants, events, ids, start_frame):
    frames = sorted(k for k in laps if k > start_frame)
    players = sorted(participants)
    times = []
    for k in frames:
        t = unpack_from('<f', laps[k], 15)[0]
        times.append(max(t, times[-1] if times else 0))
    neutral, active, passes = [], {}, []
    for k, code in sorted(set(events)):
        if k <= start_frame:
            continue
        if code[:4] == b'SCAR':
            kind, state = code[4:6]
            if kind in (1, 2) and state == 0:
                active[kind] = k
            if state == 3 and kind in active:
                neutral.append((active.pop(kind), k))
        if code[:4] == b'OVTK':
            passes.append((k, code[4], code[5]))
    neutral.extend((k, frames[-1]) for k in active.values())

    result = []
    for k, a, b in passes:
        if a == b or max(a, b) >= len(ids) or not (ids[a] and ids[b]):
            continue
        i = bisect_left(frames, k)
        if i == len(frames):
            continue
        t = times[i]
        lo = bisect_left(times, t-2)
        hi = bisect_left(times, t+2)
        if hi >= len(frames) or any(x <= frames[hi] and y >= frames[lo] for x, y in neutral):
            continue
        p = bisect_right(players, k)-1
        if p < 0 or any(participants[j][30+57*a] for j in players[p:bisect_right(players, frames[hi])]):
            continue
        # Position, lap, pit state and race status relative to car position offset.
        x, y = 61+57*a, 61+57*b
        if any(laps[j][o+2] or laps[j][o+13] != 2 or not laps[j][o]
               for j in frames[lo:hi+1] for o in (x, y)):
            continue
        if not any(laps[j][x] > laps[j][y] for j in frames[bisect_left(times, t-.5):i+1]):
            continue
        # Allow for a small offset between event and lap packet delivery.
        after = bisect_left(times, t+.1)
        if after >= hi or any(laps[j][x] >= laps[j][y] for j in frames[after:hi+1]):
            continue
        if any(times[j]-times[j-1] > .5 for j in range(lo+1, hi+1)):
            continue
        result.append([laps[frames[i]][x+1], ids[a], ids[b]])
    return result
