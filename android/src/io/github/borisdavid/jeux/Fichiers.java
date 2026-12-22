package io.github.borisdavid.jeux;

import android.content.ContentProvider;
import android.content.ContentValues;
import android.content.Context;
import android.database.Cursor;
import android.database.MatrixCursor;
import android.net.Uri;
import android.os.ParcelFileDescriptor;
import android.provider.OpenableColumns;
import java.io.File;
import java.io.FileNotFoundException;

/** Prête un fichier du cache à l'appareil photo ou à la feuille de partage (accès donné au cas par cas). */
public class Fichiers extends ContentProvider {
  static File dossier(Context c) { File d = new File(c.getCacheDir(), "partage"); d.mkdirs(); return d; }
  static Uri uri(File f) { return new Uri.Builder().scheme("content").authority("io.github.borisdavid.jeux.fichiers").appendPath(f.getName()).build(); }

  private File fichier(Uri u) throws FileNotFoundException {
    String n = u.getLastPathSegment();
    if (n == null || n.contains("/") || n.startsWith(".")) throw new FileNotFoundException();
    return new File(dossier(getContext()), n);
  }

  @Override public boolean onCreate() { return true; }
  @Override public String getType(Uri u) { return String.valueOf(u).endsWith(".png") ? "image/png" : "image/jpeg"; }
  @Override public ParcelFileDescriptor openFile(Uri u, String mode) throws FileNotFoundException {
    return ParcelFileDescriptor.open(fichier(u), ParcelFileDescriptor.parseMode(mode));
  }
  @Override public Cursor query(Uri u, String[] cols, String s, String[] a, String o) {
    try {
      File f = fichier(u);
      MatrixCursor c = new MatrixCursor(new String[] { OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE });
      c.addRow(new Object[] { f.getName(), f.length() });
      return c;
    } catch (FileNotFoundException e) { return null; }
  }
  @Override public Uri insert(Uri u, ContentValues v) { return null; }
  @Override public int delete(Uri u, String s, String[] a) { return 0; }
  @Override public int update(Uri u, ContentValues v, String s, String[] a) { return 0; }
}
