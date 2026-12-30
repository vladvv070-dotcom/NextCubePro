/* ============================================================
   Next Cube Pro -- hardware timers over Bluetooth (beta)
   GAN Smart Timer and Halo, QiYi Smart Timer and QiYi adapter.
   Both kinds are turned into the same events:
     hands     the hands lie on the timer
     ready     the timer may be started
     released  the hands left too early
     running, stopped (with the time in ms), idle, inspection, gone
   ============================================================ */

const SmartTimers = (() => {
    const uuid = short => `0000${short}-0000-1000-8000-00805f9b34fb`;
    const bytesOf = view => new Uint8Array(view.buffer, view.byteOffset, view.byteLength);

    async function listen(characteristic, onBytes) {
        characteristic.addEventListener('characteristicvaluechanged', event => onBytes(bytesOf(event.target.value).slice()));
        await characteristic.startNotifications();
    }

    // ── GAN ──
    // FE, length, two bytes more, state, time (minutes, seconds, ms), CRC-16/CCITT
    const GAN = { service: uuid('fff0'), state: uuid('fff5') };
    const GAN_STATES = [null, 'ready', 'released', 'running', 'stopped', 'idle', 'hands', null];

    function crcCcitt(bytes) {
        let crc = 0xffff;
        for (const byte of bytes) {
            crc ^= byte << 8;
            for (let i = 0; i < 8; i++) crc = (crc & 0x8000 ? (crc << 1) ^ 0x1021 : crc << 1) & 0xffff;
        }
        return crc;
    }

    function readGan(bytes) {
        const end = bytes.length - 2;
        if (end < 4 || bytes[0] !== 0xfe || (bytes[end] | bytes[end + 1] << 8) !== crcCcitt(bytes.slice(2, end))) return null;
        const state = GAN_STATES[bytes[3]];
        if (!state) return null;
        if (state !== 'stopped') return { state };
        return end < 8 ? null : { state, ms: bytes[4] * 60000 + bytes[5] * 1000 + (bytes[6] | bytes[7] << 8) };
    }

    async function connectGan(server, device, emit) {
        const service = await server.getPrimaryService(GAN.service);
        await listen(await service.getCharacteristic(GAN.state), bytes => {
            const event = readGan(bytes);
            if (event) emit(event);
        });
    }

    // ── QiYi ──
    // Messages: number, answer to number, command, length, data, CRC-16/MODBUS.
    // They are cut into blocks of 16 bytes, each one encrypted by itself.
    // The timer talks only after a greeting with its own Bluetooth address.
    const QIYI = {
        service: uuid('fd50'), company: 0x0504,
        write: '00000001-0000-1001-8001-00805f9b07d0', notify: '00000002-0000-1001-8001-00805f9b07d0'
    };
    const HELLO = 0x0001, STATE = 0x1003;
    const QIYI_STATES = ['idle', 'inspection', 'ready', 'running', 'stopped', 'stopped', null];

    function crcModbus(bytes) {
        let crc = 0xffff;
        for (const byte of bytes) {
            crc ^= byte;
            for (let i = 0; i < 8; i++) crc = crc & 1 ? (crc >> 1) ^ 0xa001 : crc >> 1;
        }
        return crc;
    }

    // The browser knows AES only as a chain of blocks (CBC). With an empty start
    // its first block is the same as a single one; to read a block, a second one
    // with a correct ending is added to it.
    const blockCipher = (() => {
        let key = null;
        const start = { name: 'AES-CBC', iv: new Uint8Array(16) };
        const getKey = () => (key ||= crypto.subtle.importKey('raw', new Uint8Array(16).fill(0x77), 'AES-CBC', false, ['encrypt', 'decrypt']));
        const encrypt = async block => new Uint8Array(await crypto.subtle.encrypt(start, await getKey(), block)).slice(0, 16);
        const decrypt = async block => {
            const ending = await encrypt(block.map(byte => byte ^ 16));
            return new Uint8Array(await crypto.subtle.decrypt(start, await getKey(), Uint8Array.of(...block, ...ending)));
        };
        return { encrypt, decrypt };
    })();

    const u32 = value => [24, 16, 8, 0].map(shift => value >>> shift & 0xff);
    const readU32 = (bytes, at) => ((bytes[at] << 24 | bytes[at + 1] << 16 | bytes[at + 2] << 8 | bytes[at + 3]) >>> 0);

    async function packQiyi(number, answerTo, command, data) {
        const message = [...u32(number), ...u32(answerTo), command >> 8, command & 0xff, data.length >> 8, data.length & 0xff, ...data];
        const crc = crcModbus(message);
        message.push(crc >> 8, crc & 0xff);
        const packets = [];
        for (let i = 0; i < message.length; i += 16) {
            const block = new Uint8Array(16).fill(1);
            block.set(message.slice(i, i + 16));
            packets.push(Uint8Array.of(...(i ? [i / 16] : [0, message.length + 2, 0x40, 0]), ...await blockCipher.encrypt(block)));
        }
        return packets;
    }

    // Puts the packets together again; gives a message when it is complete
    function qiyiReader() {
        let next = 0, size = 0, data = [];
        return async packet => {
            if (packet[0] !== next) next = 0;
            if (packet[0] !== next) return null;
            if (next === 0) { size = packet[1] - 2; data = []; }
            const body = packet.slice(next === 0 ? 4 : 1);
            next++;
            for (let i = 0; i + 16 <= body.length; i += 16) data.push(...await blockCipher.decrypt(body.slice(i, i + 16)));
            if (data.length < size) return null;
            next = 0;
            const end = 12 + (data[10] << 8 | data[11]);
            if (size < end + 2 || crcModbus(data.slice(0, end)) !== (data[end] << 8 | data[end + 1])) return null;
            return { number: readU32(data, 0), answerTo: readU32(data, 4), command: data[8] << 8 | data[9], data: data.slice(12, end) };
        };
    }

    function readQiyi({ command, data }) {
        if (command !== STATE) return null;
        // A solve from the memory of the timer. It only wants an answer: a solve
        // seen live has already been counted.
        if (data[0] === 1 && data[1] === 1) return { answer: true };
        if (data[0] !== 4 || data[1] !== 4) return null;
        const state = QIYI_STATES[data[4]];
        if (!state) return null;
        return state === 'stopped' ? { state, ms: readU32(data, 5) } : { state };
    }

    const parseMac = text => {
        const digits = String(text || '').replace(/[^0-9a-f]/gi, '');
        return digits.length === 12 ? digits.match(/../g).map(pair => parseInt(pair, 16)) : null;
    };
    const showMac = bytes => bytes.map(byte => byte.toString(16).padStart(2, '0')).join(':').toUpperCase();

    // "QY-Adapter-1A2B": the last four signs are the end of the address
    function macFromName(name) {
        const match = /^QY-(Timer|Adapter).*-([0-9A-F]{4})$/i.exec(name.trim());
        return match && parseMac(`CC${match[1].toLowerCase() === 'timer' ? 'A1' : 'A8'}0000${match[2]}`);
    }

    // The address is sent around by the timer itself, but not every browser shows it
    function macFromAir(device, ms = 3000) {
        if (typeof device.watchAdvertisements !== 'function') return Promise.resolve(null);
        return new Promise(resolve => {
            const stop = new AbortController();
            const done = mac => { clearTimeout(timer); stop.abort(); resolve(mac); };
            const timer = setTimeout(done, ms, null);
            device.addEventListener('advertisementreceived', event => {
                const view = event.manufacturerData?.get(QIYI.company);
                if (view?.byteLength >= 6) done([...bytesOf(view).slice(0, 6)].reverse());
            }, { signal: stop.signal });
            device.watchAdvertisements({ signal: stop.signal }).catch(() => done(null));
        });
    }

    async function connectQiyi(server, device, emit, askMac) {
        const saveKey = `smartTimerMac:${device.name}`;
        const service = await server.getPrimaryService(QIYI.service);
        const output = await service.getCharacteristic(QIYI.write);
        const read = qiyiReader();
        let answered = null, queue = Promise.resolve();

        const send = async (...message) => {
            for (const packet of await packQiyi(...message)) await output.writeValue(packet);
        };
        const receive = async packet => {
            const message = await read(packet);
            if (!message) return;
            answered?.();
            const event = readQiyi(message);
            if (event?.answer) await send(message.answerTo + 1, message.number, STATE, [0]);
            else if (event) emit(event);
        };
        // One after another: a packet must not overtake the one before
        await listen(await service.getCharacteristic(QIYI.notify), packet => {
            queue = queue.then(() => receive(packet)).catch(error => console.warn('QiYi timer:', error));
        });

        const greet = async mac => {
            const reply = new Promise(resolve => {
                const timer = setTimeout(resolve, 2500, false);
                answered = () => { clearTimeout(timer); resolve(true); };
            });
            await send(1, 0, HELLO, [0, 0, 0, 0, 0, 33, 8, 0, 1, 5, 90, ...[...mac].reverse()]);
            return reply;
        };

        const known = [() => parseMac(AppStorage.getRaw(saveKey)), () => macFromAir(device), () => macFromName(device.name || '')];
        let last = null;
        for (const find of known) {
            const mac = await find();
            if (!mac || showMac(mac) === last) continue;
            last = showMac(mac);
            if (await greet(mac)) return AppStorage.setRaw(saveKey, last);
        }
        const typed = parseMac(await askMac(device.name, last || ''));
        if (!typed) throw new DOMException('No address', 'AbortError');
        if (!await greet(typed)) throw new Error('The timer does not answer');
        AppStorage.setRaw(saveKey, showMac(typed));
    }

    // Shows the list of the browser and connects the chosen timer
    async function connect({ onEvent, onDevice, askMac, device: known }) {
        const device = known ?? await navigator.bluetooth.requestDevice({
            filters: ['GAN', 'gan', 'Gan', 'QY-Timer', 'QY-Adapter'].map(namePrefix => ({ namePrefix })),
            optionalServices: [GAN.service, QIYI.service],
            optionalManufacturerData: [QIYI.company]
        });
        onDevice?.(device);
        let open = true;
        const emit = event => { if (open) onEvent(event); };
        const gone = () => { emit({ state: 'gone' }); open = false; };
        try {
            const server = await device.gatt.connect();
            await (/^QY-/i.test(device.name || '') ? connectQiyi : connectGan)(server, device, emit, askMac);
        } catch (error) {
            open = false;
            device.gatt.disconnect();
            throw error;
        }
        device.addEventListener('gattserverdisconnected', gone, { once: true });
        if (!device.gatt.connected) throw new Error('The connection was lost');
        return {
            name: device.name || '',
            disconnect() { open = false; device.gatt.disconnect(); }
        };
    }

    return { connect, parseMac, readGan, packQiyi, qiyiReader, readQiyi, macFromName, crcCcitt };
})();
