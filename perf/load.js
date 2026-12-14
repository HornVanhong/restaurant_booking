// NFR-007 (SPEC-007 §2.1): 50 users, 1 s between each user's requests, half searching and half asking availability,
// measured after a warm-up. TC-183 and TC-184 are the two thresholds. Booking is reported without a target.
import http from "k6/http";
import { check, sleep } from "k6";
import exec from "k6/execution";

const BASE = __ENV.BASE_URL;
const WARMUP = __ENV.WARMUP;
const DURATION = __ENV.DURATION;
const seconds = (text) => Number(text.slice(0, -1)) * (text.endsWith("m") ? 60 : 1);
const after = (...parts) => `${parts.reduce((sum, p) => sum + seconds(p), 0)}s`;

const users = (name, start, duration) => ({
  executor: "constant-vus",
  vus: 25,
  startTime: start,
  duration,
  exec: name,
  gracefulStop: "5s",
});

export const options = {
  scenarios: {
    warmup_search: users("search", "0s", WARMUP),
    warmup_availability: users("availability", "0s", WARMUP),
    search: users("search", after(WARMUP, "5s"), DURATION),
    availability: users("availability", after(WARMUP, "5s"), DURATION),
    // Afterwards, so that it does not disturb the two measured above.
    booking: { ...users("booking", after(WARMUP, "5s", DURATION, "10s"), "1m"), vus: 10 },
  },
  thresholds: {
    "http_req_duration{scenario:search}": ["p(95)<300"],
    "http_req_duration{scenario:availability}": ["p(95)<300"],
    "http_req_failed{scenario:search}": ["rate==0"],
    "http_req_failed{scenario:availability}": ["rate==0"],
    // Not targets: a threshold that always holds makes k6 print the figures.
    "http_req_duration{name:book}": ["max>=0"],
    "http_reqs{scenario:search}": ["count>0"],
    "http_reqs{scenario:availability}": ["count>0"],
  },
  summaryTrendStats: ["med", "p(95)", "p(99)", "max", "count"],
  setupTimeout: "5m",
};

const pick = (list) => list[Math.floor(Math.random() * list.length)];
const between = (from, to) => from + Math.floor(Math.random() * (to - from + 1));
const WORDS = ["noodle", "garden", "river", "lotus", "spice", "rice", "mango", "palm", "house", "terrace"];
const PROVINCES = ["KH-12", "KH-17", "KH-18", "KH-3", "KH-7"];
const restaurant = () => `perf-restaurant-${between(1, 200)}`;

/** A Phnom Penh calendar date `days` from today (UTC+7 all year). */
const date = (days) => new Date(Date.now() + 7 * 3600e3 + days * 86400e3).toISOString().slice(0, 10);

/** Customers for the booking part, signed up before the clock starts. */
export function setup() {
  const tokens = [];
  const run = Date.now();
  // At most 5 upcoming reservations per customer, so enough customers for every attempt.
  for (let i = 0; i < 200; i++) {
    const response = http.post(
      `${BASE}/api/v1/auth/register`,
      JSON.stringify({
        accountType: "CUSTOMER",
        email: `load-${run}-${i}@perf.invalid`,
        password: `load test only ${run}`,
        displayName: "Load test",
      }),
      { headers: { "Content-Type": "application/json" }, tags: { name: "register" } },
    );
    check(response, { "registered": (r) => r.status === 201 });
    tokens.push(response.json("accessToken"));
  }
  return { tokens };
}

export function search() {
  const filters = [
    "",
    `q=${pick(WORDS)}`,
    `cuisine=perf-cuisine-${between(1, 10)}`,
    `province=${pick(PROVINCES)}`,
    `partySize=${between(1, 8)}`,
    `q=${pick(WORDS)}&province=KH-12&partySize=${between(1, 6)}`,
    `sort=newest&page=${between(0, 5)}`,
  ];
  const response = http.get(`${BASE}/api/v1/restaurants?${pick(filters)}`, { tags: { name: "search" } });
  check(response, { "search 200": (r) => r.status === 200 });
  sleep(1);
}

export function availability() {
  const response = http.get(
    `${BASE}/api/v1/restaurants/${restaurant()}/availability?date=${date(between(1, 14))}&partySize=${between(1, 6)}`,
    { tags: { name: "availability" } },
  );
  check(response, { "availability 200": (r) => r.status === 200 && r.json("slots").length > 0 });
  sleep(1);
}

/** One booking per customer at most a few times, on dates with free tables. */
export function booking(data) {
  const n = exec.scenario.iterationInTest;
  const time = `${String(between(11, 19)).padStart(2, "0")}:${pick(["00", "15", "30", "45"])}`;
  const response = http.post(
    `${BASE}/api/v1/restaurants/${restaurant()}/reservations`,
    JSON.stringify({ startsAt: `${date(20 + (Math.floor(n / data.tokens.length) % 30))}T${time}:00+07:00`, partySize: 2 }),
    {
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${data.tokens[n % data.tokens.length]}` },
      tags: { name: "book" },
    },
  );
  check(response, { "booked": (r) => r.status === 201 });
  sleep(1);
}
