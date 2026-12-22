import { test } from 'node:test';
import assert from 'node:assert/strict';
import { faceOf, networkGroups } from '../src/web/map.js';

const live = (name, addresses, supplier = null) => ({ name, state: 'live', addresses, supplier });
const at = (ip, asn, ports = [], more = {}) => ({ ip, asn, edge: null, seen: { ports }, ...more });
const networks = [{ asn: 1, name: 'One' }, { asn: 2, name: 'Two' }];

test('names are grouped by network and by the addresses they share', () => {
  const groups = networkGroups({
    networks,
    addresses: [at('192.0.2.1', 1), at('192.0.2.2', 1), at('198.51.100.1', 2)],
    names: [
      live('a.example', ['192.0.2.1', '192.0.2.2']),
      live('b.example', ['192.0.2.2', '192.0.2.1']),
      live('c.example', ['192.0.2.1']),
      live('d.example', ['198.51.100.1']),
      { name: 'gone.example', state: 'gone', addresses: [] },
    ],
  });
  assert.deepEqual(groups.map((g) => [g.network.name, g.names]), [['One', 3], ['Two', 1]]);
  assert.deepEqual(groups[0].servers.map((s) => s.names.map((n) => n.name)), [['a.example', 'b.example'], ['c.example']]);
});

test('a name with addresses in two networks appears in both', () => {
  const groups = networkGroups({
    networks,
    addresses: [at('192.0.2.1', 1), at('198.51.100.1', 2)],
    names: [live('a.example', ['192.0.2.1', '198.51.100.1', '10.0.0.1'])],
  });
  assert.deepEqual(groups.map((g) => [g.network.name, g.servers[0].ips]), [['One', ['192.0.2.1']], ['Two', ['198.51.100.1']]]);
});

test('an address that was not checked is still on the map', () => {
  const [group] = networkGroups({ networks, addresses: [], names: [live('a.example', ['192.0.2.1'])] });
  assert.equal(group.network, null);
  assert.deepEqual(group.servers[0].ips, ['192.0.2.1']);
});

test('a row shows the most serious marks of all its addresses', () => {
  const marks = { 'port:ip:192.0.2.2:3306': 'high', 'port:ip:192.0.2.2:443': 'medium', 'cves:ip:192.0.2.2': 'medium', 'ip:192.0.2.2': 'high' };
  const server = {
    ips: ['192.0.2.1', '192.0.2.2'],
    addresses: [at('192.0.2.1', 1, [80, 443]), at('192.0.2.2', 1, [443, 3306])],
    names: [live('a.example', [])],
  };
  const face = faceOf(server, (ref) => marks[ref]);
  assert.equal(face.ip, '192.0.2.2');
  assert.deepEqual(face.ports.map((p) => p.port), [80, 443, 3306]);
  assert.deepEqual(face.ports[1], { port: 443, ref: 'ip:192.0.2.2', level: 'medium' });
  assert.deepEqual(face.ports[2], { port: 3306, ref: 'ip:192.0.2.2', level: 'high' });
  assert.deepEqual(face.flaws, { ref: 'ip:192.0.2.2', level: 'medium' });
});

test('servers of a supplier show no ports, unless one of our own names uses them', () => {
  const heroku = { name: 'Heroku', kind: 'site' };
  const server = (...names) => ({ ips: ['192.0.2.1'], addresses: [at('192.0.2.1', 1, [443])], names });
  assert.deepEqual(faceOf(server(live('a.example', [], heroku)), () => undefined), { ip: '192.0.2.1', supplier: heroku, ports: [], flaws: null });
  const mixed = faceOf(server(live('a.example', [], heroku), live('b.example', [])), () => undefined);
  assert.equal(mixed.supplier, null);
  assert.equal(mixed.ports.length, 1);
});
