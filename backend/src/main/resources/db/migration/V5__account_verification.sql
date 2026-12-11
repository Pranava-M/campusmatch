-- Email verification, company (HR) verification, profile details and preferences.
alter table app_user add column email_verified boolean default false not null;
alter table app_user add column email_code_hash varchar(100);
alter table app_user add column email_code_expires timestamp(6) with time zone;
alter table app_user add column email_code_attempts integer default 0 not null;
alter table app_user add column email_code_sent_at timestamp(6) with time zone;
alter table app_user add column job_title varchar(120);
alter table app_user add column phone varchar(30);
alter table app_user add column company_website varchar(200);
alter table app_user add column linkedin_url varchar(200);
alter table app_user add column company_status varchar(12) default 'NONE' not null;
alter table app_user add column company_method varchar(12);
alter table app_user add column company_note varchar(1000);
alter table app_user add column company_requested_at timestamp(6) with time zone;
alter table app_user add column company_reviewed_at timestamp(6) with time zone;
alter table app_user add column preferences varchar(2000);

-- Accounts made before verification existed keep working.
update app_user set email_verified = true;
