/**
 * 路线实拍卡的一个开关（事项 243 · T6）：讲解卡打开时为 true，导演照「资料」的规矩停飞，收起后接着飞。
 * 单独一个小文件：界面层和实拍卡两个按需包都读它，不放进主包里的 state/cosmicJourney.ts。
 */
import { signal } from '@preact/signals';

export const journeyPhotoOpen = signal<boolean>(false);
