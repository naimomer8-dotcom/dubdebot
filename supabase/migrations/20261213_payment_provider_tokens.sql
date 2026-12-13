-- Which provider issued the stored card token (renewals must charge through the same provider).
-- Existing tokens were all issued by Cardcom.
alter table users add column if not exists card_provider text;
update users set card_provider = 'cardcom' where card_token is not null and card_provider is null;
