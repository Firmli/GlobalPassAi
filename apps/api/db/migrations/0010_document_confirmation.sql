-- The student's final confirmation of an uploaded document. Once set, the file is locked until someone rejects it.
ALTER TABLE client_documents ADD COLUMN confirmed_at DATETIME(3) NULL AFTER read_note;
