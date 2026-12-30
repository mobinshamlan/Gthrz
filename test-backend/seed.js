/** Made-up people and events, so every screen has something real to show. Dates follow today. */

export const PEOPLE = {
  host: { phone: "+966500000001", name: "Noor Alharbi" },
  guest: { phone: "+966500000002", name: "Faisal Omar" },
};

const OTHERS = [
  ["+966500000011", "Lina Saad"],
  ["+966500000012", "Omar Khalid"],
  ["+966500000013", "Maha Fahad"],
  ["+966500000014", "Yousef Nasser"],
  ["+966500000015", "Sara Tariq"],
  ["+966500000016", "Turki Majed"],
  ["+966500000017", "Reem Adel"],
  ["+966500000018", "Hamad Saleh"],
];

const NOOR = PEOPLE.host.phone;
const FAISAL = PEOPLE.guest.phone;
const [LINA, OMAR, MAHA, YOUSEF, SARA, TURKI, REEM, HAMAD] = OTHERS.map(([phone]) => phone);

/** A local time `days` from today, e.g. at(3, 20) = in three days at 8 PM. */
function at(days, hour, minute = 0) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  date.setHours(hour, minute, 0, 0);
  return date.toISOString();
}

function events() {
  return [
    {
      title: "Noor Turns 30",
      host: NOOR,
      date_time: at(3, 20),
      event_type: "birthday",
      cover_key: "birthday_3",
      visibility: "private",
      approval_required: true,
      invite_code: "NOOR30",
      capacity: 30,
      details: "Dinner first, cake at ten, then music until late. Parking is behind the building.",
      dress_code: "Smart casual",
      audience: "Mixed",
      allow_plus_one: true,
      // Typed by hand and hidden until 12 hours before: the guest must not see it yet.
      location: "Villa 12, Olive Street, Al Malqa",
      location_name: "Villa 12, Olive Street, Al Malqa",
      location_visibility: "reveal",
      reveal_hours_before: 12,
      lineup: [
        { name: "Dinner", startTime: "20:30" },
        { name: "Cake", startTime: "22:00" },
        { name: "Sara, live set", startTime: "22:30" },
      ],
      rsvps: [[FAISAL, "going"], [LINA, "going", true], [OMAR, "going"], [MAHA, "going"], [YOUSEF, "going"], [SARA, "going"], [REEM, "pending"], [HAMAD, "pending"], [TURKI, "maybe"]],
      bring: [["Speaker", FAISAL, "done"], ["Ice", OMAR, "open"], ["Dessert", null, "open"], ["Card games", null, "open"]],
    },
    {
      title: "Thursday Majlis",
      host: NOOR,
      date_time: at(1, 21),
      event_type: "gathering",
      cover_key: "ghabga_1",
      visibility: "private",
      invite_code: "MAJLIS",
      details: "Coffee, cards, and the match on the big screen.",
      location: "Al Nakheel, Riyadh",
      location_name: "Al Nakheel",
      location_address: "Al Nakheel, Riyadh 12381",
      location_lat: 24.7425,
      location_lng: 46.6361,
      location_visibility: "now",
      location_exact_audience: "all_viewers",
      rsvps: [[FAISAL, "going"], [OMAR, "going"], [TURKI, "going"], [HAMAD, "going"]],
      bring: [["Dates", TURKI, "open"]],
    },
    {
      title: "عشاء الجمعة",
      host: FAISAL,
      date_time: at(4, 20, 30),
      event_type: "dinner",
      cover_key: "dinner_2",
      visibility: "private",
      approval_required: true,
      invite_code: "ASHA44",
      capacity: 12,
      details: "كبسة على الفحم، والحلى عليكم.",
      location: "Al Yasmin, Riyadh",
      location_name: "Al Yasmin",
      location_address: "Al Yasmin, Riyadh 13326",
      location_lat: 24.8262,
      location_lng: 46.6403,
      location_visibility: "now",
      rsvps: [[NOOR, "pending"], [LINA, "going"], [OMAR, "going"], [REEM, "going"]],
    },
    {
      title: "Pizza Night",
      host: FAISAL,
      date_time: at(6, 19),
      event_type: "dinner",
      cover_key: "dinner_1",
      visibility: "public",
      invite_code: "PIZZA7",
      capacity: 20,
      details: "The oven is hot from seven. Bring a topping nobody expects.",
      location: "Hittin, Riyadh",
      location_name: "Hittin",
      location_address: "Hittin, Riyadh 13512",
      location_lat: 24.7665,
      location_lng: 46.6063,
      location_visibility: "now",
      location_exact_audience: "all_viewers",
      rsvps: [[NOOR, "going"], [SARA, "going"], [YOUSEF, "going"], [MAHA, "maybe"]],
      bring: [["Mozzarella", NOOR, "open"], ["Basil", null, "open"]],
    },
    {
      title: "Desert Lights",
      host: TURKI,
      date_time: at(9, 22),
      event_type: "rave",
      cover_key: "rave_1",
      visibility: "public",
      approval_required: true,
      invite_code: "LIGHTS",
      capacity: 200,
      details: "Three sound systems, one sunrise. Bring a jacket.",
      location: "Thumamah, Riyadh",
      location_name: "Thumamah",
      location_lat: 25.205,
      location_lng: 46.65,
      location_address: "Thumamah, Riyadh",
      location_visibility: "reveal",
      reveal_hours_before: 6,
      price_mode: "paid",
      price_amount: 120,
      price_currency: "SAR",
      rsvps: [[OMAR, "going"], [SARA, "going"], [REEM, "going"], [HAMAD, "going"], [LINA, "going"]],
    },
    {
      title: "Omar & Lina",
      host: OMAR,
      date_time: at(16, 19, 30),
      event_type: "wedding",
      cover_key: "wedding_1",
      visibility: "private",
      invite_code: "OLOL26",
      details: "Please arrive by half past seven. Dinner follows.",
      dress_code: "Formal",
      location: "Diriyah, Riyadh",
      location_name: "Diriyah",
      location_lat: 24.7343,
      location_lng: 46.5756,
      location_address: "Diriyah, Riyadh 13711",
      location_visibility: "now",
      rsvps: [[NOOR, "going"], [FAISAL, "going"], [SARA, "going"], [MAHA, "going"], [TURKI, "going"]],
    },
    {
      title: "Farewell, Yousef",
      host: YOUSEF,
      date_time: at(12, 21),
      event_type: "party",
      cover_key: "party_1",
      visibility: "public",
      invite_code: "BYEYSF",
      details: "One last night before London.",
      location: "Al Olaya, Riyadh",
      location_name: "Al Olaya",
      location_lat: 24.6951,
      location_lng: 46.6796,
      location_address: "Al Olaya, Riyadh 12211",
      location_visibility: "now",
      location_exact_audience: "all_viewers",
      rsvps: [[MAHA, "going"], [HAMAD, "going"]],
    },
    {
      title: "Uno Tournament",
      host: MAHA,
      date_time: at(2, 20),
      event_type: "gathering",
      cover_key: "gathering_1",
      visibility: "public",
      invite_code: "UNOUNO",
      capacity: 16,
      details: "Sixteen players, one trophy, no mercy.",
      location: "Al Rabwah, Riyadh",
      location_name: "Al Rabwah",
      location_lat: 24.6929,
      location_lng: 46.7577,
      location_address: "Al Rabwah, Riyadh",
      location_visibility: "now",
      location_exact_audience: "all_viewers",
      rsvps: [[REEM, "going"], [LINA, "going"], [YOUSEF, "going"], [OMAR, "going"]],
    },
    {
      title: "Class of 26",
      host: SARA,
      date_time: at(20, 18),
      event_type: "graduation",
      cover_key: "graduation_5",
      visibility: "public",
      invite_code: "CLASS6",
      details: "Four years, one party.",
      location: "Al Nafal, Riyadh",
      location_name: "Al Nafal",
      location_lat: 24.7785,
      location_lng: 46.6748,
      location_address: "Al Nafal, Riyadh",
      location_visibility: "now",
      location_exact_audience: "all_viewers",
      rsvps: [[MAHA, "going"], [REEM, "going"]],
    },
    {
      title: "Living Room Sessions",
      host: NOOR,
      date_time: at(-9, 20),
      event_type: "gathering",
      cover_key: "gathering_2",
      visibility: "private",
      invite_code: "LIVING",
      details: "Four friends, two guitars.",
      location: "Al Malqa, Riyadh",
      location_name: "Al Malqa",
      location_lat: 24.8105,
      location_lng: 46.5985,
      location_visibility: "now",
      rsvps: [[FAISAL, "going"], [SARA, "going"], [LINA, "going"]],
    },
    {
      title: "Roof Party",
      host: OMAR,
      date_time: at(-23, 21),
      event_type: "party",
      cover_key: "party_2",
      visibility: "private",
      invite_code: "ROOF99",
      location: "Al Olaya, Riyadh",
      location_name: "Al Olaya",
      location_lat: 24.6951,
      location_lng: 46.6796,
      location_visibility: "now",
      rsvps: [[NOOR, "going"], [FAISAL, "going"]],
    },
    {
      title: "Beach Day",
      host: NOOR,
      date_time: at(7, 9),
      event_type: "gathering",
      cover_key: "party_3",
      visibility: "private",
      status: "cancelled",
      cancellation_reason: "Too windy this weekend. New date soon.",
      invite_code: "BEACH1",
      location: "Half Moon Bay",
      location_name: "Half Moon Bay",
      location_lat: 26.1486,
      location_lng: 50.0306,
      location_visibility: "now",
      rsvps: [[FAISAL, "going"], [OMAR, "going"]],
    },
  ];
}

export async function seed(db) {
  const people = [...Object.values(PEOPLE).map((p) => [p.phone, p.name]), ...OTHERS];
  const names = new Map(people);

  await db.transaction(async (tx) => {
    for (const [phone, name] of people) {
      // Fixed ids, so a saved login still works after the sample data starts again.
      const id = `00000000-0000-4000-8000-${phone.slice(1)}`;
      await tx.query(
        `WITH u AS (INSERT INTO auth.users (id, phone) VALUES ($1, $2) RETURNING id)
         INSERT INTO public.profiles (id, phone, full_name) SELECT id, $3, $4 FROM u`,
        [id, phone.slice(1), phone, name],
      );
    }
    for (const [i, { host, rsvps = [], bring = [], ...event }] of events().entries()) {
      // Fixed ids here too: a link to one of these events opens for whoever gets it.
      const row = { id: `10000000-0000-4000-8000-${String(i + 1).padStart(12, "0")}`, ...event, host_phone: host, host_name: names.get(host) };
      const keys = Object.keys(row);
      const columns = keys.map((k) => `"${k}"`).join(", ");
      const saved = await tx.query(
        `INSERT INTO public.events (${columns}) SELECT ${columns} FROM jsonb_populate_record(NULL::public.events, $1::jsonb) RETURNING id`,
        [JSON.stringify(row)],
      );
      const id = saved.rows[0].id;
      for (const [phone, status, plusOne = false] of rsvps) {
        await tx.query("INSERT INTO public.rsvps (event_id, user_phone, status, plus_one) VALUES ($1, $2, $3, $4)", [id, phone, status, plusOne]);
      }
      for (const [title, phone, status] of bring) {
        await tx.query(
          "INSERT INTO public.event_contributions (event_id, title, assigned_user_phone, status) VALUES ($1, $2, $3, $4)",
          [id, title, phone, status],
        );
      }
    }
  });
}
