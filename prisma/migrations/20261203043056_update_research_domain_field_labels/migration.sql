-- Update default system field labels for Research Domains to match institutional terminology.
UPDATE `research_domain_fields`
SET `label` = 'Crux of the Domain'
WHERE `name` = 'shortDescription'
  AND `is_system` = true
  AND `label` = 'Short Description';

UPDATE `research_domain_fields`
SET `label` = 'Description'
WHERE `name` = 'description'
  AND `is_system` = true
  AND `label` = 'Full Description';
