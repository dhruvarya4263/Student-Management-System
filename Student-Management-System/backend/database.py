"""
database.py
===========
Centralized MySQL database connection handling.

This is the ONLY file in the project that should ever open a raw
MySQL connection. Every other module (students.py, subjects.py,
marks.py, results.py) imports `get_db_connection` or the
`db_cursor` context manager from here.

Using a connection pool avoids the overhead of opening a brand
new TCP connection to MySQL on every single request, which is a
common beginner mistake that hurts performance.
"""

from contextlib import contextmanager

import mysql.connector
from mysql.connector import pooling, Error as MySQLError

from config import Config


# ---------------------------------------------------------------
# Connection Pool
# ---------------------------------------------------------------
# A pool is created once when this module is first imported.
# `pool_reset_session=True` ensures leftover transaction state
# from a previous request never leaks into the next one.
# ---------------------------------------------------------------
_connection_pool = None


def _init_pool():
    """Lazily initialize the global connection pool (singleton)."""
    global _connection_pool
    if _connection_pool is None:
        _connection_pool = pooling.MySQLConnectionPool(
            pool_name="sms_pool",
            pool_size=10,
            pool_reset_session=True,
            host=Config.DB_HOST,
            user=Config.DB_USER,
            password=Config.DB_PASSWORD,
            database=Config.DB_NAME,
            port=Config.DB_PORT,
        )
    return _connection_pool


def get_db_connection():
    """
    Return a live connection borrowed from the pool.

    Callers are responsible for closing the connection when done
    (or better yet, use the `db_cursor` context manager below,
    which handles this automatically).
    """
    pool = _init_pool()
    return pool.get_connection()


@contextmanager
def db_cursor(dictionary=True, commit=False):
    """
    Context manager that yields a (connection, cursor) pair and
    guarantees the cursor and connection are always closed, even
    if an exception is raised.

    Usage:
        with db_cursor(commit=True) as (conn, cursor):
            cursor.execute("INSERT INTO students (...) VALUES (...)", params)

    Args:
        dictionary (bool): If True, rows are returned as dicts
            (column_name -> value) instead of plain tuples. This
            makes it trivial to convert query results to JSON.
        commit (bool): If True, automatically commits the
            transaction on success and rolls back on error.
    """
    conn = None
    cursor = None
    try:
        conn = get_db_connection()
        cursor = conn.cursor(dictionary=dictionary)
        yield conn, cursor
        if commit:
            conn.commit()
    except MySQLError:
        if conn and commit:
            conn.rollback()
        raise
    finally:
        if cursor is not None:
            cursor.close()
        if conn is not None:
            conn.close()  # returns the connection to the pool


def test_connection():
    """
    Quick sanity check used at server startup to verify the
    database is reachable before the Flask app starts serving
    requests. Prints a friendly message either way.
    """
    try:
        with db_cursor() as (conn, cursor):
            cursor.execute("SELECT 1")
            cursor.fetchone()
        print(f"[OK] Connected to MySQL database '{Config.DB_NAME}' successfully.")
        return True
    except MySQLError as err:
        print(f"[ERROR] Could not connect to MySQL database: {err}")
        print("        Please verify backend/config.py credentials and that "
              "MySQL is running, and that schema.sql has been executed.")
        return False
