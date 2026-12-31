import os

# Set before importing the API so pytest always selects the disposable test database.
os.environ["UNIHUB_MODE"] = "test"
