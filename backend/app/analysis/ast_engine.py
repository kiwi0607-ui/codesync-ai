
import ast


class ASTEngine:

    def parse_code(self, code: str):
        try:
            tree = ast.parse(code)

            return {
                "success": True,
                "tree": tree,
                "error": None
            }

        except SyntaxError as error:
            return {
                "success": False,
                "tree": None,
                "error": {
                    "type": "SyntaxError",
                    "message": error.msg,
                    "line": error.lineno,
                    "column": error.offset
                }
            }

    def extract_information(self, tree):
        information = {
            "functions": [],
            "classes": [],
            "loops": [],
            "conditions": [],
            "imports": []
        }

        for node in ast.walk(tree):

            if isinstance(
                node,
                (ast.FunctionDef, ast.AsyncFunctionDef)
            ):
                information["functions"].append({
                    "name": node.name,
                    "line": node.lineno
                })

            elif isinstance(node, ast.ClassDef):
                information["classes"].append({
                    "name": node.name,
                    "line": node.lineno
                })

            elif isinstance(
                node,
                (ast.For, ast.While, ast.AsyncFor)
            ):
                information["loops"].append({
                    "type": type(node).__name__,
                    "line": node.lineno
                })

            elif isinstance(node, ast.If):
                information["conditions"].append({
                    "line": node.lineno
                })

            elif isinstance(
                node,
                (ast.Import, ast.ImportFrom)
            ):
                information["imports"].append({
                    "line": node.lineno,
                    "statement": ast.unparse(node)
                })

        return information

    def analyze(self, code: str):
        result = self.parse_code(code)

        if not result["success"]:
            return {
                "success": False,
                "error": result["error"]
            }

        information = self.extract_information(
            result["tree"]
        )

        return {
            "success": True,
            "information": information
        }
