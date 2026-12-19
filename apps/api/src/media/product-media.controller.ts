import {
  Body,
  BadRequestException,
  Controller,
  Delete,
  Get,
  Header,
  Param,
  Post,
  Put,
  StreamableFile,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import {
  cuidParamSchema,
  productImageUploadMetadataSchema,
  PRODUCT_IMAGE_LIMITS,
  updateProductImageSchema,
  type UpdateProductImageInput,
} from '@mensah-rentals/validation';
import type { StaffUserResponse } from '@mensah-rentals/types';
import { memoryStorage } from 'multer';

import { Public } from '../auth/public.decorator';
import { CurrentStaffUser } from '../auth/current-staff-user.decorator';
import { AllowMultipart } from '../auth/origin.guard';
import { ZodBodyPipe } from '../auth/zod-body.pipe';
import { RequirePermissions } from '../authorization/require-permissions.decorator';
import { ProductMediaService } from './product-media.service';

@Controller('admin/products/:productId/images')
export class AdminProductMediaController {
  constructor(private readonly media: ProductMediaService) {}

  @Get(':imageId')
  @RequirePermissions('product.view')
  @Header('Cache-Control', 'private, no-store')
  @Header('Content-Type', 'image/webp')
  async preview(
    @Param('productId', new ZodBodyPipe(cuidParamSchema)) productId: string,
    @Param('imageId', new ZodBodyPipe(cuidParamSchema)) imageId: string,
  ) {
    return new StreamableFile(await this.media.readPreview(productId, imageId));
  }

  @Post()
  @RequirePermissions('product.update')
  @AllowMultipart()
  @UseInterceptors(
    FileInterceptor('file', {
      storage: memoryStorage(),
      limits: { fileSize: PRODUCT_IMAGE_LIMITS.maxSourceBytes, files: 1 },
    }),
  )
  upload(
    @Param('productId', new ZodBodyPipe(cuidParamSchema)) productId: string,
    @UploadedFile() file: Express.Multer.File,
    @Body(new ZodBodyPipe(productImageUploadMetadataSchema))
    body: { altText: string },
    @CurrentStaffUser() user: StaffUserResponse,
  ) {
    if (!file?.buffer) throw new BadRequestException('Image file is required');
    return this.media.upload(productId, file.buffer, body.altText, user.id);
  }

  @Put(':imageId')
  @RequirePermissions('product.update')
  update(
    @Param('productId', new ZodBodyPipe(cuidParamSchema)) productId: string,
    @Param('imageId', new ZodBodyPipe(cuidParamSchema)) imageId: string,
    @Body(new ZodBodyPipe(updateProductImageSchema))
    input: UpdateProductImageInput,
    @CurrentStaffUser() user: StaffUserResponse,
  ) {
    return this.media.update(productId, imageId, input, user.id);
  }

  @Delete(':imageId')
  @RequirePermissions('product.update')
  remove(
    @Param('productId', new ZodBodyPipe(cuidParamSchema)) productId: string,
    @Param('imageId', new ZodBodyPipe(cuidParamSchema)) imageId: string,
    @CurrentStaffUser() user: StaffUserResponse,
  ) {
    return this.media.remove(productId, imageId, user.id);
  }
}

@Controller('media/products')
export class PublicProductMediaController {
  constructor(private readonly media: ProductMediaService) {}

  @Public()
  @Get(':productId/:filename')
  @Header('Cache-Control', 'no-store')
  @Header('Content-Type', 'image/webp')
  async image(
    @Param('productId', new ZodBodyPipe(cuidParamSchema)) productId: string,
    @Param('filename') filename: string,
  ) {
    return new StreamableFile(await this.media.read(productId, filename));
  }
}
