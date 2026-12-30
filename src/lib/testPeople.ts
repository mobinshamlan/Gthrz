/** The two people a visitor can be in the test version. They match test-backend/seed.js. */
export const TEST_PEOPLE = {
  host: { phone: "+966500000001", firstName: "Noor", role: "host" },
  guest: { phone: "+966500000002", firstName: "Faisal", role: "guest" },
} as const;

export type TestPerson = keyof typeof TEST_PEOPLE;
export const TEST_CODE = "123456";
