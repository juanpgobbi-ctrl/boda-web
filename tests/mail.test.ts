import { describe, expect, it } from 'vitest';
import { composeMail, type MailPerson } from '../functions/_lib/mail';

const p = (name: string, extra: Partial<MailPerson> = {}): MailPerson => ({ name, is_child: 0, age: null, is_plus_one: 0, att_welcome: null, att_wedding: null, att_lunch: null, menu: null, diet: null, ...extra });
const reply = { arrival: '2028-06-08', departure: null, staying: 'Hotel', need_help: 0, shuttle: 1, contact: 'a@b.c', song: null, message: 'Allá vamos' };

describe('composeMail', () => {
  it('says who comes, with whom, menu, allergies and what is still missing', () => {
    const m = composeMail('Carlos', 'wedding', [p('Carlos', { att_wedding: 1, menu: 'vegan', diet: 'nueces' }), p('Lu', { att_wedding: 1, is_child: 1, age: 4, menu: 'kids' }), p('Marta', { att_wedding: 0, is_plus_one: 1 })], reply, ['wedding'], ['wedding', 'welcome', 'trip']);
    expect(m.subject).toBe('Boda: Carlos, vienen 2');
    for (const s of ['Carlos, menú vegano, alergias o restricciones: nueces', 'Lu (niño/a, 4 años), menú infantil', 'No vienen (1):\n  Marta (pareja)', 'Allá vamos', 'Falta que confirmen: Noche de bienvenida, Viaje.']) expect(m.text).toContain(s);
  });
  it('keeps the subject on one line and leaves diet out of the other parts', () => {
    const m = composeMail('A\r\nBcc: x', 'welcome', [p('A', { att_welcome: 1, diet: 'nueces' })], reply, ['wedding', 'welcome'], ['wedding', 'welcome']);
    expect(m.subject).not.toMatch(/[\r\n]/);
    expect(m.text).not.toContain('nueces');
    expect(m.text).toContain('Ya confirmaron todo.');
  });
  it('lists the travel details', () => expect(composeMail('A', 'trip', [], reply, [], ['trip']).text).toContain('Llegada: 08.06.2028\nSalida: sin fecha\nSe aloja en: Hotel'));
});
