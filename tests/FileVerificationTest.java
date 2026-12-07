package br.com.impulso.local;

import java.io.*;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;

public class FileVerificationTest {
    static void reject(byte[] actual, byte[] expected) throws Exception {
        try { FileVerification.verify(new ByteArrayInputStream(actual), expected); }
        catch (IOException e) { return; }
        throw new AssertionError("Invalid readback accepted");
    }
    public static void main(String[] args) throws Exception {
        byte[] expected = "Missão concluída: progresso 🏆".repeat(2000).getBytes(StandardCharsets.UTF_8);
        FileVerification.verify(new ByteArrayInputStream(expected), expected);
        reject(Arrays.copyOf(expected, expected.length-1), expected);
        reject(Arrays.copyOf(expected, expected.length+1), expected);
        byte[] altered = expected.clone(); altered[8192] ^= 1;
        reject(altered, expected);
        try { FileVerification.verify(null, expected); throw new AssertionError("Missing stream accepted"); } catch (IOException ok) {}
        System.out.println("PASS: exact UTF-8 readback, truncation, extra bytes, corruption and missing stream.");
    }
}
