import { Context } from 'cordis';
import { LfvsVideo, LfvsUploader, LfvsVideoStat } from 'lfvs-core';
declare module '@cordisjs/plugin-webui' {
    interface Events {
        'lfvs/get-uploaders'(): Promise<LfvsUploader[]>;
        'lfvs/get-videos'(): Promise<LfvsVideo[]>;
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
    }
}
export declare const inject: string[];
export declare function apply(ctx: Context, config: any): void;
