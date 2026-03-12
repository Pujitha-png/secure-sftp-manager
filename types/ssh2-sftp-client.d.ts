declare module "ssh2-sftp-client" {
	import { Readable, Writable } from "node:stream";

	interface SftpConnectOptions {
		host: string;
		port: number;
		username: string;
		password: string;
		readyTimeout?: number;
		retries?: number;
		retry_factor?: number;
		retry_minTimeout?: number;
	}

	interface SftpEntry {
		name: string;
		type: string;
		size: number;
		modifyTime: number;
		rights: {
			user: string;
			group: string;
			other: string;
		};
	}

	interface SftpStats {
		size: number;
		modifyTime: number;
	}

	interface GetOptions {
		encoding?: BufferEncoding | null;
	}

	export default class SftpClient {
		connect(options: SftpConnectOptions): Promise<void>;
		end(): Promise<void>;
		list(path: string): Promise<SftpEntry[]>;
		stat(path: string): Promise<SftpStats>;
		exists(path: string): Promise<false | "d" | "-" | "l">;
		createReadStream(path: string): Readable;
		createWriteStream(path: string): Writable;
		mkdir(path: string, recursive?: boolean): Promise<void>;
		rmdir(path: string, recursive: boolean): Promise<void>;
		delete(path: string): Promise<void>;
		rename(fromPath: string, toPath: string): Promise<void>;
		get(path: string, dst?: undefined, options?: GetOptions): Promise<string | Buffer>;
	}
}
