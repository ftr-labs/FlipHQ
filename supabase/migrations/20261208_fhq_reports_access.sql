grant insert, select on public."FHQ_reports" to service_role;
alter table public."FHQ_api_usage"
  drop constraint "FHQ_api_usage_service_check",
  add constraint "FHQ_api_usage_service_check"
  check (service = any (array['flipbot', 'places', 'ebay', 'parse', 'photo', 'market', 'report']));
