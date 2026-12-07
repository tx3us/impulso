package br.com.impulso.local;

import java.io.IOException;
import java.io.InputStream;

final class FileVerification {
    private FileVerification() {}
    static void verify(InputStream in, byte[] expected) throws IOException {
        if (in == null) throw new IOException("Missing readback");
        byte[] buffer = new byte[8192];
        int offset = 0, count;
        while ((count = in.read(buffer)) != -1) {
            if (count == 0) throw new IOException("No read progress");
            if (count > expected.length - offset) throw new IOException("Length mismatch");
            for (int i = 0; i < count; i++)
                if (buffer[i] != expected[offset + i]) throw new IOException("Content mismatch");
            offset += count;
        }
        if (offset != expected.length) throw new IOException("Truncated file");
    }
}
