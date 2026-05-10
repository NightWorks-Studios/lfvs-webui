import { Context } from 'cordis';
import { LfvsVideo, LfvsUploader, LfvsVideoStat } from 'lfvs-core';
declare module '@cordisjs/plugin-webui' {
    interface Events {
        'lfvs/get-uploaders'(params?: {
            platform?: string;
            search?: string;
        }): Promise<LfvsUploader[]>;
        'lfvs/get-videos'(params?: {
            platform?: string;
            search?: string;
        }): Promise<(LfvsVideo & {
            uploaderName: string;
        })[]>;
        'lfvs/add-uploader'(data: {
            uid: string;
            platform: string;
        }): Promise<void>;
        'lfvs/delete-uploader'(id: number): Promise<void>;
        'lfvs/add-video'(data: {
            videoId: string;
            platform: string;
            uploaderId: number;
        }): Promise<void>;
        'lfvs/delete-video'(id: number): Promise<void>;
        'lfvs/get-history'(videoId: string): Promise<LfvsVideoStat[]>;
        'lfvs/toggle-video-subscription'(id: number): Promise<{
            isSubscribed: boolean;
        }>;
        'lfvs/toggle-uploader-subscription'(id: number): Promise<{
            isSubscribed: boolean;
        }>;
    }
}
export declare const inject: string[];
export declare function apply(ctx: Context): void;
