/*
  Warnings:

  - You are about to drop the column `purchsePrice` on the `directitems` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE `directitems` DROP COLUMN `purchsePrice`,
    ADD COLUMN `purchasePrice` DOUBLE NULL;
