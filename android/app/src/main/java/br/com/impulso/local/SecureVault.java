package br.com.impulso.local;

import android.content.Context;
import android.os.Build;
import android.security.keystore.KeyGenParameterSpec;
import android.security.keystore.KeyProperties;
import android.system.ErrnoException;
import android.system.Os;
import android.system.OsConstants;

import androidx.core.util.AtomicFile;

import java.io.DataInputStream;
import java.io.EOFException;
import java.io.File;
import java.io.FileDescriptor;
import java.io.FileInputStream;
import java.io.FileNotFoundException;
import java.io.FileOutputStream;
import java.io.IOException;
import java.nio.ByteBuffer;
import java.nio.CharBuffer;
import java.nio.charset.CharacterCodingException;
import java.nio.charset.CoderResult;
import java.nio.charset.CodingErrorAction;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.nio.file.LinkOption;
import java.security.GeneralSecurityException;
import java.security.Key;
import java.security.KeyStore;
import java.security.ProviderException;
import java.util.Arrays;

import javax.crypto.BadPaddingException;
import javax.crypto.Cipher;
import javax.crypto.IllegalBlockSizeException;
import javax.crypto.KeyGenerator;
import javax.crypto.SecretKey;
import javax.crypto.spec.GCMParameterSpec;

/** A local snapshot sealed to an app package and an Android Keystore key. */
public final class SecureVault {
    public static final int MAX_STATE_BYTES = 5 * 1024 * 1024;

    private static final Object PROCESS_LOCK = new Object();
    private static final String FILE_NAME = "impulso-vault.bin";
    private static final String KEY_ALIAS = "impulso.secure-vault.aes.v1";
    private static final String KEYSTORE = "AndroidKeyStore";
    private static final String CIPHER = "AES/GCM/NoPadding";
    private static final byte[] DOMAIN = "br.com.impulso.local/secure-vault\0".getBytes(StandardCharsets.US_ASCII);
    private static final int MAGIC = 0x49564c54; // IVLT
    private static final int FORMAT_VERSION = 1;
    private static final int HEADER_BYTES = Integer.BYTES + Integer.BYTES + Long.BYTES;
    private static final int IV_BYTES = 12;
    private static final int TAG_BYTES = 16;
    private static final int OVERHEAD = HEADER_BYTES + IV_BYTES + TAG_BYTES;
    private static final Snapshot ABSENT = new Snapshot(0, null);

    private final File directory;
    private final byte[] packageName;

    public SecureVault(Context context) {
        directory = context.getNoBackupFilesDir();
        packageName = context.getPackageName().getBytes(StandardCharsets.UTF_8);
    }

    public Snapshot read() throws VaultException {
        synchronized (PROCESS_LOCK) {
            return readLocked(openVault());
        }
    }

    /** Increments the committed revision only if the authenticated snapshot matches the caller's revision. */
    public Snapshot compareAndSet(long expectedRevision, String serializedState) throws VaultException {
        if (expectedRevision < 0 || expectedRevision == Long.MAX_VALUE) {
            throw failure(ErrorCode.INVALID_STATE);
        }
        synchronized (PROCESS_LOCK) {
            AtomicFile vault = openVault();
            Snapshot old = readLocked(vault);
            if (old.revision != expectedRevision) throw failure(ErrorCode.REVISION_MISMATCH);

            long revision = expectedRevision + 1;
            byte[] header = ByteBuffer.allocate(HEADER_BYTES)
                    .putInt(MAGIC).putInt(FORMAT_VERSION).putLong(revision).array();
            ByteBuffer utf8 = encode(serializedState);
            try {
                Cipher cipher = Cipher.getInstance(CIPHER);
                cipher.init(Cipher.ENCRYPT_MODE, loadKey(old.revision == 0));
                addAssociatedData(cipher, header);
                byte[] iv = cipher.getIV();
                if (iv == null || iv.length != IV_BYTES) throw failure(ErrorCode.KEY_UNAVAILABLE);
                byte[] sealed = cipher.doFinal(utf8.array(), 0, utf8.position());
                if (sealed.length != utf8.position() + TAG_BYTES) throw failure(ErrorCode.KEY_UNAVAILABLE);
                writeLocked(vault, header, iv, sealed);
            } catch (GeneralSecurityException | ProviderException | SecurityException e) {
                throw failure(ErrorCode.KEY_UNAVAILABLE);
            } finally {
                Arrays.fill(utf8.array(), (byte) 0);
            }

            Snapshot written = readLocked(vault);
            if (written.revision != revision || !serializedState.equals(written.body)) {
                throw failure(ErrorCode.IO);
            }
            return written;
        }
    }

    private AtomicFile openVault() throws VaultException {
        try {
            if (directory == null || !directory.isDirectory()) throw failure(ErrorCode.IO);
            // The AndroidX implementation also stages the first write on older API levels.
            return new AtomicFile(new File(directory, FILE_NAME));
        } catch (SecurityException e) {
            throw failure(ErrorCode.IO);
        }
    }

    private Snapshot readLocked(AtomicFile vault) throws VaultException {
        FileInputStream opened;
        try {
            opened = vault.openRead();
        } catch (FileNotFoundException e) {
            // Only a positively absent committed record is an empty vault. AtomicFile may
            // have to restore a legacy backup before it can open the main file.
            if (committedFileAbsent(vault)) return ABSENT;
            throw failure(ErrorCode.IO);
        } catch (SecurityException e) {
            throw failure(ErrorCode.IO);
        }

        try (DataInputStream source = new DataInputStream(opened)) {
            long total = opened.getChannel().size();
            if (total <= OVERHEAD || total > (long) MAX_STATE_BYTES + OVERHEAD) {
                throw failure(ErrorCode.CORRUPT);
            }
            byte[] header = new byte[HEADER_BYTES];
            source.readFully(header);
            ByteBuffer fields = ByteBuffer.wrap(header);
            if (fields.getInt() != MAGIC || fields.getInt() != FORMAT_VERSION) {
                throw failure(ErrorCode.CORRUPT);
            }
            long revision = fields.getLong();
            if (revision <= 0) throw failure(ErrorCode.CORRUPT);

            byte[] iv = new byte[IV_BYTES];
            source.readFully(iv);
            byte[] sealed = new byte[(int) total - HEADER_BYTES - IV_BYTES];
            source.readFully(sealed);
            if (source.read() != -1) throw failure(ErrorCode.CORRUPT);
            return new Snapshot(revision, decrypt(header, iv, sealed));
        } catch (EOFException e) {
            throw failure(ErrorCode.CORRUPT);
        } catch (IOException | SecurityException e) {
            throw failure(ErrorCode.IO);
        }
    }

    private boolean committedFileAbsent(AtomicFile vault) throws VaultException {
        try {
            File rollback = new File(directory, FILE_NAME + ".bak");
            return Files.notExists(vault.getBaseFile().toPath(), LinkOption.NOFOLLOW_LINKS)
                    && Files.notExists(rollback.toPath(), LinkOption.NOFOLLOW_LINKS);
        } catch (SecurityException e) {
            throw failure(ErrorCode.IO);
        }
    }

    private String decrypt(byte[] header, byte[] iv, byte[] sealed) throws VaultException {
        byte[] clear;
        try {
            Cipher cipher = Cipher.getInstance(CIPHER);
            cipher.init(Cipher.DECRYPT_MODE, loadKey(false), new GCMParameterSpec(TAG_BYTES * 8, iv));
            addAssociatedData(cipher, header);
            clear = cipher.doFinal(sealed);
        } catch (BadPaddingException | IllegalBlockSizeException e) {
            throw failure(ErrorCode.CORRUPT);
        } catch (GeneralSecurityException | ProviderException | SecurityException e) {
            throw failure(ErrorCode.KEY_UNAVAILABLE);
        }

        try {
            if (clear.length == 0 || clear.length > MAX_STATE_BYTES) throw failure(ErrorCode.CORRUPT);
            return StandardCharsets.UTF_8.newDecoder()
                    .onMalformedInput(CodingErrorAction.REPORT)
                    .onUnmappableCharacter(CodingErrorAction.REPORT)
                    .decode(ByteBuffer.wrap(clear)).toString();
        } catch (CharacterCodingException e) {
            throw failure(ErrorCode.CORRUPT);
        } finally {
            Arrays.fill(clear, (byte) 0);
        }
    }

    private void addAssociatedData(Cipher cipher, byte[] header) {
        cipher.updateAAD(DOMAIN);
        cipher.updateAAD(packageName);
        cipher.updateAAD(header);
    }

    private static SecretKey loadKey(boolean allowCreation) throws VaultException {
        try {
            KeyStore keyStore = KeyStore.getInstance(KEYSTORE);
            keyStore.load(null);
            if (keyStore.containsAlias(KEY_ALIAS)) {
                Key key = keyStore.getKey(KEY_ALIAS, null);
                if (key instanceof SecretKey && KeyProperties.KEY_ALGORITHM_AES.equals(key.getAlgorithm())
                        && key.getFormat() == null) return (SecretKey) key;
                throw failure(ErrorCode.KEY_UNAVAILABLE);
            }
            if (!allowCreation) throw failure(ErrorCode.KEY_UNAVAILABLE);

            KeyGenerator generator = KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, KEYSTORE);
            generator.init(new KeyGenParameterSpec.Builder(KEY_ALIAS,
                    KeyProperties.PURPOSE_ENCRYPT | KeyProperties.PURPOSE_DECRYPT)
                    .setKeySize(256)
                    .setBlockModes(KeyProperties.BLOCK_MODE_GCM)
                    .setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE)
                    .setRandomizedEncryptionRequired(true)
                    .build());
            return generator.generateKey();
        } catch (GeneralSecurityException | IOException | ProviderException | SecurityException e) {
            throw failure(ErrorCode.KEY_UNAVAILABLE);
        }
    }

    private static ByteBuffer encode(String state) throws VaultException {
        if (state == null || state.isEmpty()) throw failure(ErrorCode.INVALID_STATE);
        if (state.length() > MAX_STATE_BYTES) throw failure(ErrorCode.TOO_LARGE);

        ByteBuffer utf8 = ByteBuffer.allocate(Math.min(state.length() * 3, MAX_STATE_BYTES));
        try {
            var encoder = StandardCharsets.UTF_8.newEncoder()
                    .onMalformedInput(CodingErrorAction.REPORT)
                    .onUnmappableCharacter(CodingErrorAction.REPORT);
            CoderResult result = encoder.encode(CharBuffer.wrap(state), utf8, true);
            if (result.isOverflow()) throw failure(ErrorCode.TOO_LARGE);
            if (result.isError()) result.throwException();
            result = encoder.flush(utf8);
            if (result.isOverflow()) throw failure(ErrorCode.TOO_LARGE);
            if (result.isError()) result.throwException();
            return utf8;
        } catch (CharacterCodingException e) {
            Arrays.fill(utf8.array(), (byte) 0);
            throw failure(ErrorCode.INVALID_STATE);
        } catch (VaultException e) {
            Arrays.fill(utf8.array(), (byte) 0);
            throw e;
        }
    }

    private void writeLocked(AtomicFile vault, byte[] header, byte[] iv, byte[] sealed) throws VaultException {
        FileOutputStream stream = null;
        try {
            stream = vault.startWrite();
            stream.write(header);
            stream.write(iv);
            stream.write(sealed);
            stream.getFD().sync();
            FileOutputStream finished = stream;
            stream = null; // AtomicFile takes ownership of the stream during commit.
            vault.finishWrite(finished);
            syncDirectory();
        } catch (IOException | ErrnoException | SecurityException e) {
            throw failure(ErrorCode.IO);
        } finally {
            if (stream != null) vault.failWrite(stream);
        }
    }

    private void syncDirectory() throws ErrnoException {
        int flags = OsConstants.O_RDONLY;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O_MR1) {
            flags |= OsConstants.O_CLOEXEC;
        }
        FileDescriptor fd = Os.open(directory.getAbsolutePath(), flags, 0);
        try {
            Os.fsync(fd);
        } finally {
            Os.close(fd);
        }
    }

    private static VaultException failure(ErrorCode code) {
        return new VaultException(code);
    }

    public static final class Snapshot {
        public final long revision;
        public final String body;

        private Snapshot(long revision, String body) {
            this.revision = revision;
            this.body = body;
        }
    }

    public enum ErrorCode {
        REVISION_MISMATCH, INVALID_STATE, TOO_LARGE, KEY_UNAVAILABLE, CORRUPT, IO
    }

    public static final class VaultException extends Exception {
        public final ErrorCode code;

        private VaultException(ErrorCode code) {
            super(code.name());
            this.code = code;
        }
    }
}
