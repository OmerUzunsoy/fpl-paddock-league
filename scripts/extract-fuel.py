"""Print fuel readings keyed by starting grid. Usage: python scripts/extract-fuel.py FILE SESSION_UID"""
import gzip
import json
import struct
import sys
from math import isfinite


def extract(path, uid):
    previous = None
    lap_packet = None
    with gzip.open(path, 'rb') as stream:
        magic = stream.read(8)
        if magic == b'F125REC1':
            stream.read(int.from_bytes(stream.read(4), 'little'))
        elif magic != b'FPLUDP\x01\0':
            raise ValueError('Unsupported recording')
        while tag := stream.read(10):
            data = stream.read(int.from_bytes(tag[8:], 'little'))
            if len(data) not in (1239, 1285) or data[7:15] != uid.to_bytes(8,'little'):
                continue
            if data[6] == 2:
                lap_packet = data
                continue
            if data[6] != 7 or not lap_packet:
                continue
            time = struct.unpack_from('<f',data,15)[0]
            if previous is None or time < previous-2:
                # The formation lap and actual start can share a session UID.
                drivers = {}
            previous = time
            if abs(time - struct.unpack_from('<f',lap_packet,15)[0]) > .5:
                continue
            for slot in range(22):
                a = 29 + slot*57
                lap = lap_packet[a+33]
                if lap_packet[a+45] != 2 or not lap or not lap_packet[a+32]:
                    continue
                car = drivers.setdefault(slot, {'grid':lap_packet[a+43]+1,'values':{}})
                kg, capacity, margin = struct.unpack_from('<fff',data,34+55*slot)
                # Unavailable channels can be zeroed when another driver takes over.
                valid = 0 < kg <= capacity and isfinite(margin)
                sample = (kg,margin) if valid else None
                if lap == 1 and time <= 2:
                    car['values'].setdefault(0,sample)
                car['values'][lap] = sample
    output = {}
    if previous is None:
        raise ValueError('Missing race status packets')
    for driver in drivers.values():
        grid, vals = driver['grid'], driver['values']
        if grid in output:
            raise ValueError('Check duplicate grid')
        output[grid] = [[round(v*100) for v in vals[i]] if vals.get(i) else None
                        for i in range(max(vals)+1)]
    return output


if __name__ == '__main__':
    print(json.dumps(extract(sys.argv[1],int(sys.argv[2])),separators=(',',':')))
