// 將 JS 時間軸與既有圖層輸出為無字、無聲 MP4；不生成音樂。
#import <Foundation/Foundation.h>
#import <AVFoundation/AVFoundation.h>
#import <CoreImage/CoreImage.h>
#import <CoreVideo/CoreVideo.h>
#import <unistd.h>

static double W,H;
static double number(NSDictionary *f,NSString *key) { return [f[key] doubleValue]; }
static CIImage *opacity(CIImage *image,double value) {
    return [image imageByApplyingFilter:@"CIColorMatrix" withInputParameters:@{@"inputAVector":[CIVector vectorWithX:0 Y:0 Z:0 W:value]}];
}
static CIImage *pose(CIImage *image,double x,double y,double scale,double rotation,double originX,double originY) {
    double ox=W*originX,oy=H*(1-originY);
    CGAffineTransform matrix=CGAffineTransformMakeTranslation(ox+x/100*W,oy-y/100*H);
    matrix=CGAffineTransformRotate(matrix,-rotation*M_PI/180);
    matrix=CGAffineTransformScale(matrix,scale,scale);
    matrix=CGAffineTransformTranslate(matrix,-ox,-oy);
    return [image imageByApplyingTransform:matrix];
}
static CIImage *load(NSString *path) {
    CIImage *image=[CIImage imageWithContentsOfURL:[NSURL fileURLWithPath:path]];
    if(!image) {fprintf(stderr,"Cannot load image\n");exit(2);}
    double scale=MAX(W/image.extent.size.width,H/image.extent.size.height);
    image=[image imageByApplyingTransform:CGAffineTransformMakeScale(scale,scale)];
    return [image imageByApplyingTransform:CGAffineTransformMakeTranslation((W-image.extent.size.width)/2,(H-image.extent.size.height)/2)];
}
int main(int argc,const char *argv[]) {
    @autoreleasepool {
        if(argc!=3) {fprintf(stderr,"Usage: render-intro timeline.json output.mp4\n");return 1;}
        NSError *error=nil;
        NSData *data=[NSData dataWithContentsOfFile:[NSString stringWithUTF8String:argv[1]]];
        NSDictionary *spec=[NSJSONSerialization JSONObjectWithData:data options:0 error:&error];
        if(!spec) {fprintf(stderr,"Invalid timeline\n");return 2;}
        W=[spec[@"width"] doubleValue];H=[spec[@"height"] doubleValue];int fps=[spec[@"fps"] intValue];
        NSArray *frames=spec[@"frames"];NSDictionary *paths=spec[@"images"];CGRect bounds=CGRectMake(0,0,W,H);
        CIImage *street=load(paths[@"street"]),*meteor=load(paths[@"meteor"]),*dust=load(paths[@"dust"]);
        CIImage *black=[[CIImage imageWithColor:[CIColor colorWithRed:0 green:0 blue:0 alpha:1]] imageByCroppingToRect:bounds];
        CIContext *context=[CIContext contextWithOptions:@{kCIContextUseSoftwareRenderer:@YES}];
        CGColorSpaceRef space=CGColorSpaceCreateWithName(kCGColorSpaceSRGB);
        NSString *output=[NSString stringWithUTF8String:argv[2]];
        if([[NSFileManager defaultManager] fileExistsAtPath:output]) {fprintf(stderr,"Output exists\n");return 3;}
        AVAssetWriter *writer=[[AVAssetWriter alloc] initWithURL:[NSURL fileURLWithPath:output] fileType:AVFileTypeMPEG4 error:&error];
        NSDictionary *settings=@{AVVideoCodecKey:AVVideoCodecTypeH264,AVVideoWidthKey:@((int)W),AVVideoHeightKey:@((int)H),
            AVVideoCompressionPropertiesKey:@{AVVideoAverageBitRateKey:@6000000,AVVideoExpectedSourceFrameRateKey:@(fps),AVVideoMaxKeyFrameIntervalKey:@(fps)}};
        AVAssetWriterInput *input=[AVAssetWriterInput assetWriterInputWithMediaType:AVMediaTypeVideo outputSettings:settings];
        input.expectsMediaDataInRealTime=NO;
        NSDictionary *attributes=@{(NSString *)kCVPixelBufferPixelFormatTypeKey:@(kCVPixelFormatType_32BGRA),
            (NSString *)kCVPixelBufferWidthKey:@((int)W),(NSString *)kCVPixelBufferHeightKey:@((int)H),
            (NSString *)kCVPixelBufferIOSurfacePropertiesKey:@{}};
        AVAssetWriterInputPixelBufferAdaptor *adaptor=[AVAssetWriterInputPixelBufferAdaptor assetWriterInputPixelBufferAdaptorWithAssetWriterInput:input sourcePixelBufferAttributes:attributes];
        if(![writer canAddInput:input]) return 4;
        [writer addInput:input];
        if(![writer startWriting]) {fprintf(stderr,"%s\n",writer.error.description.UTF8String);return 5;}
        [writer startSessionAtSourceTime:kCMTimeZero];
        for(NSUInteger i=0;i<frames.count;i++) {
            @autoreleasepool {
                NSDate *deadline=[NSDate dateWithTimeIntervalSinceNow:15];
                while(!input.readyForMoreMediaData) {
                    if(writer.status==AVAssetWriterStatusFailed||[deadline timeIntervalSinceNow]<0) {fprintf(stderr,"Encoder stalled: %s\n",writer.error.description.UTF8String);return 6;}
                    usleep(1000);
                }
                CVPixelBufferRef pixel=NULL;
                if(CVPixelBufferPoolCreatePixelBuffer(NULL,adaptor.pixelBufferPool,&pixel)!=kCVReturnSuccess) return 7;
                NSDictionary *f=frames[i];double boost=1+number(f,@"glow")*.25;
                CIImage *scene=[street imageByApplyingFilter:@"CIColorMatrix" withInputParameters:@{
                    @"inputRVector":[CIVector vectorWithX:boost Y:0 Z:0 W:0],@"inputGVector":[CIVector vectorWithX:0 Y:boost Z:0 W:0],
                    @"inputBVector":[CIVector vectorWithX:0 Y:0 Z:boost W:0]}];
                CIImage *moving=pose(meteor,number(f,@"meteorX"),number(f,@"meteorY"),number(f,@"meteorScale"),0,.57,.36);
                scene=[opacity(moving,number(f,@"meteor")) imageByCompositingOverImage:scene];
                scene=[opacity(dust,number(f,@"dust")) imageByCompositingOverImage:scene];
                scene=[pose(scene,number(f,@"x"),number(f,@"y"),number(f,@"scale"),number(f,@"rotation"),.5,.54) imageByCompositingOverImage:black];
                CIImage *flash=[[CIImage imageWithColor:[CIColor colorWithRed:1 green:.94 blue:.83 alpha:number(f,@"flash")]] imageByCroppingToRect:bounds];
                scene=[flash imageByCompositingOverImage:scene];scene=[[opacity(black,number(f,@"black")) imageByCompositingOverImage:scene] imageByCroppingToRect:bounds];
                [context render:scene toCVPixelBuffer:pixel bounds:bounds colorSpace:space];
                if(![adaptor appendPixelBuffer:pixel withPresentationTime:CMTimeMake((int64_t)i,fps)]) {fprintf(stderr,"%s\n",writer.error.description.UTF8String);return 8;}
                CVPixelBufferRelease(pixel);
                if(i%90==0) {printf("Rendered %lu/%lu\n",(unsigned long)i,(unsigned long)frames.count);fflush(stdout);}
            }
        }
        [input markAsFinished];dispatch_semaphore_t done=dispatch_semaphore_create(0);
        [writer finishWritingWithCompletionHandler:^{dispatch_semaphore_signal(done);}];dispatch_semaphore_wait(done,DISPATCH_TIME_FOREVER);
        CGColorSpaceRelease(space);
        if(writer.status!=AVAssetWriterStatusCompleted) {fprintf(stderr,"%s\n",writer.error.description.UTF8String);return 9;}
        printf("Created %lu frames at %d fps: %s\n",(unsigned long)frames.count,fps,output.UTF8String);
    }
    return 0;
}
