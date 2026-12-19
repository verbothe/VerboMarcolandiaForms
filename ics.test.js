const assert = require("assert"), { ler } = require("./ics.js");
const ics = `BEGIN:VCALENDAR
BEGIN:VEVENT
UID:aniv1@google.com
DTSTART;VALUE=DATE:19900115
DTEND;VALUE=DATE:19900116
RRULE:FREQ=YEARLY
SUMMARY:Aniversário da Maria 🎂
END:VEVENT
BEGIN:VEVENT
UID:reu1@google.com
DTSTART;TZID=America/Fortaleza:20270105T193000
DTEND;TZID=America/Fortaleza:20270105T210000
SUMMARY:Reunião de\\, líderes
LOCATION:Templo
END:VEVENT
BEGIN:VEVENT
UID:utc@google.com
DTSTART:20270110T220000Z
DTEND:20270110T230000Z
SUMMARY:Ensaio
END:VEVENT
BEGIN:VEVENT
UID:sem@google.com
DTSTART;TZID=America/Sao_Paulo:20261202T190000
RRULE:FREQ=WEEKLY;BYDAY=WE;COUNT=10
EXDATE;TZID=America/Sao_Paulo:20261223T190000
SUMMARY:Culto de quarta
END:VEVENT
BEGIN:VEVENT
UID:bis@google.com
DTSTART;VALUE=DATE:20000229
RRULE:FREQ=YEARLY
SUMMARY:Niver do João
END:VEVENT
BEGIN:VEVENT
UID:cas@google.com
DTSTART;VALUE=DATE:20150620
RRULE:FREQ=YEARLY
SUMMARY:Aniversário de casamento Ana e Pedro
END:VEVENT
BEGIN:VEVENT
UID:nome@google.com
DTSTART;VALUE=DATE:19850301
RRULE:FREQ=YEARLY
SUMMARY:Maria das Dores Silva
END:VEVENT
BEGIN:VEVENT
UID:velho@google.com
DTSTART;VALUE=DATE:20240314
SUMMARY:Evento antigo
END:VEVENT
END:VCALENDAR`;
const r = ler(ics, "2026-12-19", "2027-12-31");
const ach = (t, d) => r.find((e) => e.titulo.startsWith(t) && (!d || e.data === d));
assert(ach("Aniversário da Maria", "2027-01-15") && ach("Aniversário da Maria").tipo === "aniversario" && !ach("Aniversário da Maria").data_fim && !ach("Aniversário da Maria").hora);
assert.deepStrictEqual([ach("Reunião").titulo, ach("Reunião").hora, ach("Reunião").hora_fim, ach("Reunião").local], ["Reunião de, líderes", "19:30", "21:00", "Templo"]);
assert.strictEqual(ach("Ensaio").hora, "19:00");
const quartas = r.filter((e) => e.titulo === "Culto de quarta").map((e) => e.data);
assert(!quartas.includes("2026-12-23") && quartas.includes("2026-12-30") && quartas.length === 6 && quartas[0] === "2026-12-30", quartas);
assert(ach("Niver do João", "2027-02-28"));
assert.strictEqual(ach("Aniversário de casamento").tipo, "casamento");
assert.strictEqual(new Set(r.map((e) => e.ext_id)).size, r.length);
assert.strictEqual(ach("Maria das Dores").tipo, "aniversario");
assert(!ach("Evento antigo"));
console.log("ok", r.length, "ocorrências");
