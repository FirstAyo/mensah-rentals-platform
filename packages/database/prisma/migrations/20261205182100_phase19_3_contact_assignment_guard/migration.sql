-- Assignment is mutable staff workflow metadata; the customer snapshot remains immutable.
CREATE OR REPLACE FUNCTION "protect_contact_enquiry_identity"()
RETURNS trigger AS $$
BEGIN
  IF (to_jsonb(NEW) - ARRAY['status', 'statusUpdatedByUserId', 'updatedAt', 'assignedToUserId'])
     IS DISTINCT FROM
     (to_jsonb(OLD) - ARRAY['status', 'statusUpdatedByUserId', 'updatedAt', 'assignedToUserId']) THEN
    RAISE EXCEPTION 'Contact enquiry submission fields are immutable';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;
