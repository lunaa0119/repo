#import <AppKit/AppKit.h>
#import <AVFoundation/AVFoundation.h>

int main(int argc, const char *argv[]) {
    @autoreleasepool {
        if (argc != 3) return 1;
        NSString *path = [NSString stringWithUTF8String:argv[1]];
        NSString *folder = [NSString stringWithUTF8String:argv[2]];
        [[NSFileManager defaultManager] createDirectoryAtPath:folder withIntermediateDirectories:YES attributes:nil error:NULL];
        AVURLAsset *asset = [AVURLAsset URLAssetWithURL:[NSURL fileURLWithPath:path] options:nil];
        NSArray *tracks = [asset tracksWithMediaType:AVMediaTypeVideo];
        if (!tracks.count) { fprintf(stderr, "No video track.\n"); return 2; }
        AVAssetTrack *track = tracks[0];
        double duration = CMTimeGetSeconds(asset.duration);
        CGSize size = track.naturalSize;
        if (!(duration >= 13.9 && duration < 14.1 && size.width == 1280 && size.height == 720)) {
            fprintf(stderr, "Unexpected duration/size: %.3f %.0fx%.0f\n", duration, size.width, size.height); return 3;
        }
        AVAssetImageGenerator *generator = [[AVAssetImageGenerator alloc] initWithAsset:asset];
        generator.appliesPreferredTrackTransform = YES;
        generator.requestedTimeToleranceBefore = kCMTimeZero;
        generator.requestedTimeToleranceAfter = kCMTimeZero;
        NSBitmapImageRep *montage = [[NSBitmapImageRep alloc] initWithBitmapDataPlanes:NULL pixelsWide:1280 pixelsHigh:1080 bitsPerSample:8 samplesPerPixel:4 hasAlpha:YES isPlanar:NO colorSpaceName:NSDeviceRGBColorSpace bytesPerRow:0 bitsPerPixel:0];
        NSGraphicsContext *context = [NSGraphicsContext graphicsContextWithBitmapImageRep:montage];
        [NSGraphicsContext saveGraphicsState]; [NSGraphicsContext setCurrentContext:context];
        NSArray *times = @[@0, @3, @5.6, @8.5, @11, @13];
        NSMutableArray *frames = [NSMutableArray array];
        for (NSUInteger i = 0; i < times.count; ++i) {
            double t = [times[i] doubleValue]; CMTime actual; NSError *error = nil;
            CGImageRef image = [generator copyCGImageAtTime:CMTimeMakeWithSeconds(t, 600) actualTime:&actual error:&error];
            if (!image) { fprintf(stderr, "Frame decode failed: %s\n", error.description.UTF8String); return 4; }
            NSBitmapImageRep *bitmap = [[NSBitmapImageRep alloc] initWithCGImage:image];
            NSData *png = [bitmap representationUsingType:NSBitmapImageFileTypePNG properties:@{}];
            NSString *frame = [folder stringByAppendingPathComponent:[NSString stringWithFormat:@"decoded-%02d.png", (int)t]];
            [png writeToFile:frame atomically:YES];
            CGContextDrawImage(context.CGContext, CGRectMake((i % 2) * 640, 1080 - (i / 2 + 1) * 360, 640, 360), image);
            [frames addObject:@{@"requested": @(t), @"actual": @(CMTimeGetSeconds(actual))}];
            CGImageRelease(image);
        }
        [NSGraphicsContext restoreGraphicsState];
        [[montage representationUsingType:NSBitmapImageFileTypePNG properties:@{}] writeToFile:[folder stringByAppendingPathComponent:@"decoded-montage.png"] atomically:YES];
        NSUInteger audio = [asset tracksWithMediaType:AVMediaTypeAudio].count;
        NSUInteger captions = [asset tracksWithMediaType:AVMediaTypeSubtitle].count + [asset tracksWithMediaType:AVMediaTypeText].count;
        NSDictionary *result = @{@"duration": @(duration), @"width": @(size.width), @"height": @(size.height),
            @"nominalFrameRate": @(track.nominalFrameRate), @"audioTracks": @(audio), @"subtitleTracks": @(captions), @"decodedFrames": frames};
        NSData *json = [NSJSONSerialization dataWithJSONObject:result options:NSJSONWritingPrettyPrinted error:NULL];
        [json writeToFile:[folder stringByAppendingPathComponent:@"video-check.json"] atomically:YES];
        puts([[NSString alloc] initWithData:json encoding:NSUTF8StringEncoding].UTF8String);
        return audio == 0 && captions == 0 ? 0 : 5;
    }
}
