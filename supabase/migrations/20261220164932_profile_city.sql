-- Météo du ciel (D25) : ville facultative, choisie à la main.
-- Une décimale, soit environ 11 km : la base ne peut pas garder une position précise.
alter table public.profiles
  add column city text,
  add column city_lat numeric(3, 1),
  add column city_lon numeric(4, 1),
  add constraint profiles_city_length check (char_length(city) between 1 and 80),
  add constraint profiles_city_lat_range check (city_lat between -90 and 90),
  add constraint profiles_city_lon_range check (city_lon between -180 and 180),
  add constraint profiles_city_complete check (num_nonnulls(city, city_lat, city_lon) in (0, 3));
