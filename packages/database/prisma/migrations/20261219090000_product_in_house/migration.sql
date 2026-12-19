ALTER TABLE "Product"
  ADD COLUMN "isInHouse" BOOLEAN NOT NULL DEFAULT false,
  ADD CONSTRAINT "Product_private_in_house" CHECK (NOT ("isActive" AND "isInHouse"));
